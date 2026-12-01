import { NextRequest, NextResponse } from 'next/server';
import * as fs from 'fs';
import * as path from 'path';
import { z } from 'zod';
import { loadExamQuestions, resolveConfinedPath, type ExamFileInfo } from '@/lib/examImporter';
import { getSupabaseAdmin } from '@/lib/supabaseServer';
import { getAuthenticatedAdmin } from '@/lib/serverAuth';

const EXAMS_ROOT =
  process.env.EXAMS_PATH?.trim() || path.join(process.cwd(), 'Exit exam Questions');

const ImportRequestSchema = z.object({
  files: z
    .array(
      z.object({
        department: z.string().min(1).max(200),
        year: z.string().min(1).max(100),
        fileName: z.string().min(1).max(200),
      }),
    )
    .max(500)
    .default([]),
});

function readExamQuestionCount(filePath: string): number {
  try {
    const content = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    return Array.isArray(content)
      ? content.length
      : content.questions?.length || content.count || 0;
  } catch {
    return 0;
  }
}

function scanDirectory(): ExamFileInfo[] {
  const results: ExamFileInfo[] = [];

  if (!fs.existsSync(EXAMS_ROOT)) return results;

  const departments = fs
    .readdirSync(EXAMS_ROOT, { withFileTypes: true })
    .filter(d => d.isDirectory() && !d.isSymbolicLink())
    .map(d => d.name);

  for (const dept of departments) {
    const deptPath = path.join(EXAMS_ROOT, dept);
    const entries = fs.readdirSync(deptPath, { withFileTypes: true });
    const years = entries
      .filter(d => d.isDirectory() && !d.isSymbolicLink())
      .map(d => d.name);

    // Support direct JSON files inside a department folder (e.g. Exit exam Questions/<Exam>/<file>.json)
    for (const entry of entries) {
      if (entry.isFile() && !entry.isSymbolicLink() && entry.name.endsWith('.json')) {
        const filePath = resolveConfinedPath(EXAMS_ROOT, path.join(dept, entry.name));
        results.push({
          department: dept,
          year: 'archive',
          filePath,
          questionCount: readExamQuestionCount(filePath),
          fileName: entry.name,
        });
      }
    }

    for (const year of years) {
      if (year === 'assets') continue;
      const yearPath = path.join(deptPath, year);
      const files = fs
        .readdirSync(yearPath, { withFileTypes: true })
        .filter(f => f.isFile() && !f.isSymbolicLink() && f.name.endsWith('.json'))
        .map(f => f.name);

      for (const file of files) {
        const filePath = resolveConfinedPath(EXAMS_ROOT, path.join(dept, year, file));
        results.push({
          department: dept,
          year,
          filePath,
          questionCount: readExamQuestionCount(filePath),
          fileName: file,
        });
      }
    }
  }

  return results.sort(
    (a, b) =>
      a.department.localeCompare(b.department) ||
      a.year.localeCompare(b.year) ||
      a.fileName.localeCompare(b.fileName),
  );
}

export async function GET() {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const files = scanDirectory();
    const depts = Array.from(new Set(files.map(f => f.department))).sort();

    return NextResponse.json({
      departments: depts,
      totalDepartments: depts.length,
      totalFiles: files.length,
      totalQuestions: files.reduce((s, f) => s + f.questionCount, 0),
      files: files.map(f => ({
        department: f.department,
        year: f.year,
        fileName: f.fileName,
        questionCount: f.questionCount,
      })),
    });
  } catch (error) {
    console.error('Error scanning exam archive:', error);
    return NextResponse.json({ error: 'Failed to scan exam archive' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = ImportRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid request payload' }, { status: 400 });
    }

    const selectedFiles = parsed.data.files;
    const allFiles = scanDirectory();
    const filesToImport = allFiles.filter(f =>
      selectedFiles.some(
        s =>
          s.department === f.department &&
          s.year === f.year &&
          s.fileName === f.fileName,
      ),
    );

    const dbClient = getSupabaseAdmin() ?? admin.supabase;
    const { data: existingRows, error: queryError } = await dbClient
      .from('questions')
      .select('id');

    if (queryError) {
      return NextResponse.json(
        { error: 'Unable to query existing questions from Supabase' },
        { status: 503 },
      );
    }

    const existingIdSet = new Set((existingRows || []).map((r: { id: string }) => r.id));

    const result: {
      file: string;
      department: string;
      imported: number;
      skipped: number;
      total: number;
      questions: Array<{
        id: string;
        question: string;
        options: string[];
        answer: string;
        explanation: string;
        topic: string;
        difficulty: string;
        source: string;
      }>;
      error?: string;
    }[] = [];

    for (const fileInfo of filesToImport) {
      try {
        const questions = loadExamQuestions(fileInfo, EXAMS_ROOT);
        const newQuestions = questions.filter(q => !existingIdSet.has(q.id));
        const skipped = questions.length - newQuestions.length;

        result.push({
          file: `${fileInfo.department}/${fileInfo.year}/${fileInfo.fileName}`,
          department: fileInfo.department,
          imported: 0,
          skipped,
          total: questions.length,
          questions: newQuestions.map(q => ({
            id: q.id,
            question: q.question,
            options: q.options,
            answer: q.answer,
            explanation: q.explanation || '',
            topic: q.topic,
            difficulty: q.difficulty || 'medium',
            source: q.source,
          })),
        });
      } catch {
        result.push({
          file: `${fileInfo.department}/${fileInfo.year}/${fileInfo.fileName}`,
          department: fileInfo.department,
          imported: 0,
          skipped: 0,
          total: 0,
          questions: [],
          error: 'Failed to parse exam file',
        });
      }
    }

    return NextResponse.json({ files: result });
  } catch (error) {
    console.error('Error importing exam archive:', error);
    return NextResponse.json({ error: 'Failed to process exam import' }, { status: 500 });
  }
}
