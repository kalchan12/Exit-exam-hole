'use server';

import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import { Byte, Note } from '@/lib/dataLoader';
import { getAuthenticatedAdmin } from '@/lib/serverAuth';

const NoteSchema = z.object({
  id: z.string().min(1).max(200),
  topic: z.string().min(1).max(200),
  course: z.string().max(200).optional(),
  title: z.string().min(1).max(300),
  summary: z.string().max(5000).optional(),
  key_points: z.array(z.string().max(1000)).optional(),
  body: z.string().max(500_000).optional(),
  images: z.array(z.string().max(2000)).optional(),
  source: z.string().max(100).optional(),
  links: z.array(z.string().max(2000)).optional(),
  date: z.string().max(100).optional(),
  label: z.string().max(100).optional(),
  major: z.enum(['CSE', 'Software', 'Both']).optional(),
  githubUrl: z.string().max(2000).optional(),
  videoUrl: z.string().max(2000).optional(),
  videoUrls: z.array(z.string().max(2000)).optional(),
});

const ByteSchema = z.object({
  id: z.string().min(1).max(200),
  topic: z.string().min(1).max(200),
  sub_topic: z.string().max(200).optional(),
  title: z.string().min(1).max(300),
  content: z.string().max(500_000),
  images: z.array(z.string().max(2000)).optional(),
  videoUrl: z.string().max(2000).optional(),
  videoUrls: z.array(z.string().max(2000)).optional(),
  relatedQuestionIds: z.array(z.string().max(200)).optional(),
  date: z.string().max(100).optional(),
  source: z.enum(['Local', 'GitHub', 'Cloud', 'system']).optional(),
  major: z.enum(['CSE', 'Software', 'Both']).optional(),
  githubUrl: z.string().max(2000).optional(),
});

const IdSchema = z.string().min(1).max(200);
const CourseNameSchema = z.string().trim().min(1).max(200);

type DataFilename = 'bytes.json' | 'notes.json' | 'courses.json';

function getDataFilePath(filename: DataFilename): string {
  return path.join(process.cwd(), 'public', 'data', filename);
}

function readJsonArray<T>(filePath: string): T[] {
  if (!fs.existsSync(filePath)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  const dirPath = path.dirname(filePath);
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

/**
 * Saves a byte to public/data/bytes.json (admin-only).
 */
export async function saveByteToLocalFile(byte: Byte): Promise<{ success: boolean; error?: string }> {
  const admin = await getAuthenticatedAdmin();
  if (!admin) return { success: false, error: 'Unauthorized' };

  const parsed = ByteSchema.safeParse(byte);
  if (!parsed.success) return { success: false, error: 'Invalid byte payload' };

  try {
    const filePath = getDataFilePath('bytes.json');
    const bytes = readJsonArray<Byte>(filePath);
    const index = bytes.findIndex(b => b.id === parsed.data.id);
    if (index !== -1) bytes[index] = parsed.data;
    else bytes.push(parsed.data);

    writeJsonAtomic(filePath, bytes);
    return { success: true };
  } catch (err: unknown) {
    console.error('Error saving byte locally:', err);
    return { success: false, error: err instanceof Error ? err.message : 'Failed to save byte' };
  }
}

/**
 * Deletes a byte from public/data/bytes.json (admin-only).
 */
export async function deleteByteFromLocalFile(id: string): Promise<{ success: boolean; error?: string }> {
  const admin = await getAuthenticatedAdmin();
  if (!admin) return { success: false, error: 'Unauthorized' };

  const parsedId = IdSchema.safeParse(id);
  if (!parsedId.success) return { success: false, error: 'Invalid byte ID' };

  try {
    const filePath = getDataFilePath('bytes.json');
    if (!fs.existsSync(filePath)) return { success: true };
    const bytes = readJsonArray<Byte>(filePath).filter(b => b.id !== parsedId.data);
    writeJsonAtomic(filePath, bytes);
    return { success: true };
  } catch (err: unknown) {
    console.error('Error deleting byte locally:', err);
    return { success: false, error: err instanceof Error ? err.message : 'Failed to delete byte' };
  }
}

/**
 * Saves a note to public/data/notes.json (admin-only).
 */
export async function saveNoteToLocalFile(note: Note): Promise<{ success: boolean; error?: string }> {
  const admin = await getAuthenticatedAdmin();
  if (!admin) return { success: false, error: 'Unauthorized' };

  const parsed = NoteSchema.safeParse(note);
  if (!parsed.success) return { success: false, error: 'Invalid note payload' };

  try {
    const filePath = getDataFilePath('notes.json');
    const notes = readJsonArray<Note>(filePath);
    const index = notes.findIndex(n => n.id === parsed.data.id);
    if (index !== -1) notes[index] = parsed.data;
    else notes.push(parsed.data);

    writeJsonAtomic(filePath, notes);
    return { success: true };
  } catch (err: unknown) {
    console.error('Error saving note locally:', err);
    return { success: false, error: err instanceof Error ? err.message : 'Failed to save note' };
  }
}

/**
 * Deletes a note from public/data/notes.json (admin-only).
 */
export async function deleteNoteFromLocalFile(id: string): Promise<{ success: boolean; error?: string }> {
  const admin = await getAuthenticatedAdmin();
  if (!admin) return { success: false, error: 'Unauthorized' };

  const parsedId = IdSchema.safeParse(id);
  if (!parsedId.success) return { success: false, error: 'Invalid note ID' };

  try {
    const filePath = getDataFilePath('notes.json');
    if (!fs.existsSync(filePath)) return { success: true };
    const notes = readJsonArray<Note>(filePath).filter(n => n.id !== parsedId.data);
    writeJsonAtomic(filePath, notes);
    return { success: true };
  } catch (err: unknown) {
    console.error('Error deleting note locally:', err);
    return { success: false, error: err instanceof Error ? err.message : 'Failed to delete note' };
  }
}

/**
 * Saves a custom course to public/data/courses.json (admin-only).
 */
export async function saveCourseToLocalFile(courseName: string): Promise<{ success: boolean; error?: string }> {
  const admin = await getAuthenticatedAdmin();
  if (!admin) return { success: false, error: 'Unauthorized' };

  const parsedName = CourseNameSchema.safeParse(courseName);
  if (!parsedName.success) return { success: false, error: 'Invalid course name' };

  try {
    const filePath = getDataFilePath('courses.json');
    const courses = readJsonArray<string>(filePath);
    if (!courses.includes(parsedName.data)) {
      courses.push(parsedName.data);
      writeJsonAtomic(filePath, courses);
    }
    return { success: true };
  } catch (err: unknown) {
    console.error('Error saving course locally:', err);
    return { success: false, error: err instanceof Error ? err.message : 'Failed to save course' };
  }
}
