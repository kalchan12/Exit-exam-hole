import { NextRequest, NextResponse } from 'next/server';
import * as fs from 'fs';
import * as path from 'path';
import { z } from 'zod';
import { loadExamQuestions, resolveConfinedPath, type ExamFileInfo } from '@/lib/examImporter';
import { getSupabaseAdmin } from '@/lib/supabaseServer';
import { getAuthenticatedAdmin } from '@/lib/serverAuth';
import { withSupabaseTimeout } from '@/lib/supabaseClient';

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
  commit: z.boolean().optional().default(true),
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

function scanDirectory(includeCounts = true): ExamFileInfo[] {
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

    for (const entry of entries) {
      if (entry.isFile() && !entry.isSymbolicLink() && entry.name.endsWith('.json')) {
        const filePath = resolveConfinedPath(EXAMS_ROOT, path.join(dept, entry.name));
        results.push({
          department: dept,
          year: 'archive',
          filePath,
          questionCount: includeCounts ? readExamQuestionCount(filePath) : 0,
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
          questionCount: includeCounts ? readExamQuestionCount(filePath) : 0,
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

    const { files: selectedFiles, commit } = parsed.data;
    const allFiles = scanDirectory(false);
    const filesToImport = allFiles.filter(f =>
      selectedFiles.some(
        s =>
          s.department === f.department &&
          s.year === f.year &&
          s.fileName === f.fileName,
      ),
    );

    const dbClient = getSupabaseAdmin() ?? admin.supabase;
    const existingIdSet = new Set<string>();
    const PAGE_SIZE = 1000;
    let offset = 0;

    while (true) {
      const { data: existingRows, error: queryError } = await withSupabaseTimeout(
        dbClient
          .from('questions')
          .select('id')
          .range(offset, offset + PAGE_SIZE - 1),
        6000,
      );

      if (queryError) {
        return NextResponse.json(
          { error: 'Supabase is currently unavailable or paused.' },
          { status: 503 },
        );
      }

      const rows = (existingRows || []) as Array<{ id: string }>;
      rows.forEach(r => existingIdSet.add(r.id));
      if (rows.length < PAGE_SIZE) break;
      offset += PAGE_SIZE;
    }

    const result: Array<{
      file: string;
      department: string;
      imported: number;
      wouldImport?: number;
      skipped: number;
      failed: number;
      total: number;
      error?: string;
    }> = [];

    for (const fileInfo of filesToImport) {
      try {
        const questions = loadExamQuestions(fileInfo, EXAMS_ROOT);
        const batchSeenIds = new Set<string>();
        const newQuestions = questions.filter(q => {
          if (existingIdSet.has(q.id) || batchSeenIds.has(q.id)) {
            return false;
          }
          batchSeenIds.add(q.id);
          return true;
        });
        const skipped = questions.length - newQuestions.length;

        let imported = 0;
        let failed = 0;

        if (commit && newQuestions.length > 0) {
          const chunkSize = 100;
          for (let i = 0; i < newQuestions.length; i += chunkSize) {
            const chunk = newQuestions.slice(i, i + chunkSize).map(q => ({
              id: q.id,
              question: q.question,
              options: q.options,
              answer: q.answer,
              explanation: q.explanation || '',
              topic: q.topic,
              difficulty: q.difficulty || 'medium',
              source: q.source,
              major: q.major ?? null,
              sub_type: q.sub_type ?? null,
              year: q.year !== undefined ? String(q.year) : null,
              image_url: q.imageUrl ?? null,
            }));
            const { error: upsertErr } = await withSupabaseTimeout(
              dbClient
                .from('questions')
                .upsert(chunk, { onConflict: 'id' }),
              8000,
            );
            if (upsertErr) {
              failed += chunk.length;
            } else {
              imported += chunk.length;
              chunk.forEach(c => existingIdSet.add(c.id));
            }
          }
        }

        result.push({
          file: `${fileInfo.department}/${fileInfo.year}/${fileInfo.fileName}`,
          department: fileInfo.department,
          imported,
          ...(commit ? {} : { wouldImport: newQuestions.length }),
          skipped,
          failed,
          total: questions.length,
        });
      } catch {
        const count = Math.max(1, readExamQuestionCount(fileInfo.filePath));
        result.push({
          file: `${fileInfo.department}/${fileInfo.year}/${fileInfo.fileName}`,
          department: fileInfo.department,
          imported: 0,
          skipped: 0,
          failed: count,
          total: count,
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
