import { supabase, isSupabaseConfigured, withSupabaseTimeout } from './supabaseClient';
import { DEFAULT_COURSES, DEPARTMENT_SOURCES } from './constants/departments';

export { DEFAULT_COURSES, DEPARTMENT_SOURCES };

export const EXAM_EXCLUDED_SOURCES = ['Resource', 'Study Material', 'GitHub', 'Local'] as const;

export const MICROCOMPUTER_COURSE_NAME = 'Microcomputer & Interfacing';

export const MICROCOMPUTER_EXAM_SOURCES = [
  'Microcomputer Ch. 1',
  'Microcomputer Ch. 2',
  'Microcomputer Ch. 3',
  'Microcomputer Ch. 4',
  'Microcomputer Ch. 5',
  'Microcomputer Ch. 6',
  'Microcomputer Final Exam',
] as const;

export function isMicrocomputerSource(source: string | null | undefined): boolean {
  if (!source) return false;
  return (MICROCOMPUTER_EXAM_SOURCES as readonly string[]).includes(source);
}

/** Filter out reference/material items so exam & daily challenge pools share the same indices. */
export function filterExamQuestions(questions: Question[]): Question[] {
  return questions.filter(
    q => q.source && !(EXAM_EXCLUDED_SOURCES as readonly string[]).includes(q.source),
  );
}

// --- Types ---

export type QuestionType = 'mcq' | 'true_false' | 'define';

export interface Question {
  id: string;
  question: string;
  options: string[];
  answer: string;
  explanation: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  source: string;
  type?: QuestionType;
  major?: string;
  sub_type?: string;
  year?: string | number;
  course?: string;
  chapter?: string;
  imageUrl?: string;
  created_at?: string;
}

export interface Note {
  id: string;
  topic: string;
  course?: string;
  title: string;
  summary?: string;
  key_points?: string[];
  body?: string;
  images?: string[];
  source?: 'Local' | 'GitHub' | 'Cloud' | 'system' | string;
  links?: string[];
  date?: string;
  label?: 'Course Material' | 'Syllabus' | 'Short Note' | string;
  major?: 'CSE' | 'Software' | 'Both';
  githubUrl?: string;
  videoUrl?: string;
  videoUrls?: string[];
}

export interface Byte {
  id: string;
  topic: string;
  sub_topic?: string;
  title: string;
  content: string;
  images?: string[];
  videoUrl?: string;
  videoUrls?: string[];
  relatedQuestionIds?: string[];
  date?: string;
  source?: 'Local' | 'GitHub' | 'Cloud' | 'system';
  major?: 'CSE' | 'Software' | 'Both';
  githubUrl?: string;
}

export interface StudyDocument {
  id: string;
  title: string;
  topic: string;
  major: string;
  file_url: string;
  storage_path?: string;
  file_size: number;
  created_at: string;
}

export type Topic = string;

// --- Cache & Backend Status ---

const OFFLINE_CACHE_TTL_MS = 15_000;

let questionsCache: Question[] | null = null;
let questionsCacheDegradedAt: number | null = null;
let microQuestionsCache: Question[] | null = null;
let notesCache: Note[] | null = null;
let notesCacheDegradedAt: number | null = null;
let bytesCache: Byte[] | null = null;
let bytesCacheDegradedAt: number | null = null;
let backendOffline = !isSupabaseConfigured();

const LOCAL_STORAGE_NOTES_KEY = 'cs_prep_custom_notes';
const LOCAL_STORAGE_BYTES_KEY = 'cs_prep_custom_bytes';
const LOCAL_STORAGE_COURSES_KEY = 'cs_prep_custom_courses';

function isCacheFresh(cached: unknown | null, degradedAt: number | null): boolean {
  if (!cached) return false;
  if (degradedAt === null) return true;
  return Date.now() - degradedAt < OFFLINE_CACHE_TTL_MS;
}

export function isBackendOffline(): boolean {
  return backendOffline || !isSupabaseConfigured();
}

export function invalidateQuestionsCache(): void {
  questionsCache = null;
  questionsCacheDegradedAt = null;
  microQuestionsCache = null;
}

export function invalidateNotesCache(): void {
  notesCache = null;
  notesCacheDegradedAt = null;
}

export function invalidateBytesCache(): void {
  bytesCache = null;
  bytesCacheDegradedAt = null;
}

export function invalidateAllContentCaches(): void {
  invalidateQuestionsCache();
  invalidateNotesCache();
  invalidateBytesCache();
}

function normalizeQuestionRow(q: Record<string, unknown>): Question {
  const diffRaw = typeof q.difficulty === 'string' ? q.difficulty.toLowerCase() : 'medium';
  const difficulty: 'easy' | 'medium' | 'hard' =
    diffRaw === 'easy' || diffRaw === 'hard' ? diffRaw : 'medium';

  const typeRaw = typeof q.type === 'string' ? q.type : undefined;
  const type: QuestionType | undefined =
    typeRaw === 'mcq' || typeRaw === 'true_false' || typeRaw === 'define' ? typeRaw : undefined;

  return {
    id: String(q.id || ''),
    question: String(q.question || ''),
    options: Array.isArray(q.options) ? q.options.map(String) : [],
    answer: String(q.answer || ''),
    explanation: String(q.explanation || ''),
    topic: String(q.topic || 'General'),
    difficulty,
    source: String(q.source || 'Manual'),
    ...(type ? { type } : {}),
    major: typeof q.major === 'string' ? q.major : undefined,
    sub_type: typeof q.sub_type === 'string' ? q.sub_type : undefined,
    year:
      typeof q.year === 'string' || typeof q.year === 'number'
        ? q.year
        : undefined,
    course: typeof q.course === 'string' ? q.course : undefined,
    chapter: typeof q.chapter === 'string' ? q.chapter : undefined,
    imageUrl:
      typeof q.imageUrl === 'string'
        ? q.imageUrl
        : typeof q.image_url === 'string'
          ? q.image_url
          : undefined,
    created_at: typeof q.created_at === 'string' ? q.created_at : undefined,
  };
}

async function fetchStaticJson<T>(relativeUrl: string): Promise<T[]> {
  if (typeof window === 'undefined') return [];
  try {
    const res = await fetch(relativeUrl);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? (data as T[]) : [];
  } catch {
    return [];
  }
}

async function fetchAllSupabaseQuestions(): Promise<{ rows: Question[]; ok: boolean }> {
  if (!isSupabaseConfigured()) {
    backendOffline = true;
    return { rows: [], ok: false };
  }

  const pageSize = 1000;
  const allRows: Question[] = [];
  let offset = 0;

  try {
    while (true) {
      const { data, error } = await withSupabaseTimeout(
        supabase
          .from('questions')
          .select('*')
          .order('id', { ascending: true })
          .range(offset, offset + pageSize - 1),
        4500,
      );

      if (error) {
        console.warn('Supabase questions unavailable, using offline data:', error.message);
        backendOffline = true;
        return { rows: [], ok: false };
      }

      const batch = (data || []).map(row => normalizeQuestionRow(row as Record<string, unknown>));
      allRows.push(...batch);

      if (batch.length < pageSize) break;
      offset += pageSize;
    }

    backendOffline = false;
    return { rows: allRows, ok: true };
  } catch (err) {
    console.warn('Supabase questions request timed out/failed:', err);
    backendOffline = true;
    return { rows: [], ok: false };
  }
}

// --- Questions (Supabase + Static Fallback) ---

export async function getQuestions(): Promise<Question[]> {
  if (isCacheFresh(questionsCache, questionsCacheDegradedAt) && questionsCache) {
    return questionsCache;
  }

  const [staticRaw, remote] = await Promise.all([
    fetchStaticJson<Record<string, unknown>>('/data/questions.json'),
    fetchAllSupabaseQuestions(),
  ]);

  const staticQuestions = staticRaw.map(normalizeQuestionRow);
  const merged = [...staticQuestions, ...remote.rows];
  const unique = Array.from(new Map(merged.map(item => [item.id, item])).values()).sort((a, b) =>
    a.id.localeCompare(b.id),
  );

  questionsCache = unique;
  questionsCacheDegradedAt = !remote.ok && isSupabaseConfigured() ? Date.now() : null;
  return unique;
}

/** Offline-first course exam prep questions for Microcomputer & Interfacing (kept separate from Exit Exams). */
export async function getMicrocomputerQuestions(): Promise<Question[]> {
  if (microQuestionsCache) return microQuestionsCache;
  const raw = await fetchStaticJson<Record<string, unknown>>('/data/microcomputer-questions.json');
  const normalized = raw.map(normalizeQuestionRow);
  if (normalized.length > 0) {
    microQuestionsCache = normalized;
  }
  return normalized;
}

// --- Local Custom Storage Helpers ---

function getCustomNotes(): Note[] {
  if (typeof window === 'undefined') return [];
  try {
    const data = localStorage.getItem(LOCAL_STORAGE_NOTES_KEY);
    return data ? (JSON.parse(data) as Note[]) : [];
  } catch {
    return [];
  }
}

function getCustomBytes(): Byte[] {
  if (typeof window === 'undefined') return [];
  try {
    const data = localStorage.getItem(LOCAL_STORAGE_BYTES_KEY);
    return data ? (JSON.parse(data) as Byte[]) : [];
  } catch {
    return [];
  }
}

export function getCustomCourses(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const data = localStorage.getItem(LOCAL_STORAGE_COURSES_KEY);
    return data ? (JSON.parse(data) as string[]) : [];
  } catch {
    return [];
  }
}

export function saveCustomNote(note: Note): void {
  if (typeof window === 'undefined') return;
  const current = getCustomNotes();
  const updated = [...current.filter(n => n.id !== note.id), note];
  localStorage.setItem(LOCAL_STORAGE_NOTES_KEY, JSON.stringify(updated));
  notesCache = null;
}

export function saveCustomByte(byte: Byte): void {
  if (typeof window === 'undefined') return;
  const current = getCustomBytes();
  const updated = [...current.filter(b => b.id !== byte.id), byte];
  localStorage.setItem(LOCAL_STORAGE_BYTES_KEY, JSON.stringify(updated));
  bytesCache = null;
}

export function deleteCustomNote(noteId: string): void {
  if (typeof window === 'undefined') return;
  const current = getCustomNotes();
  const updated = current.filter(n => n.id !== noteId);
  localStorage.setItem(LOCAL_STORAGE_NOTES_KEY, JSON.stringify(updated));
  notesCache = null;
}

export function deleteCustomByte(byteId: string): void {
  if (typeof window === 'undefined') return;
  const current = getCustomBytes();
  const updated = current.filter(b => b.id !== byteId);
  localStorage.setItem(LOCAL_STORAGE_BYTES_KEY, JSON.stringify(updated));
  bytesCache = null;
}

export function saveCustomCourse(courseName: string): void {
  if (typeof window === 'undefined') return;
  const current = getCustomCourses();
  if (!current.includes(courseName)) {
    localStorage.setItem(LOCAL_STORAGE_COURSES_KEY, JSON.stringify([...current, courseName]));
  }
}

// --- Courses, Notes, Bytes & Documents ---

export async function getCourses(): Promise<string[]> {
  const localFileCourses = await fetchStaticJson<string>('/data/courses.json');

  let dbCourses: string[] = [];
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await withSupabaseTimeout(
        supabase.from('courses').select('name'),
        4000,
      );
      if (!error && data) {
        dbCourses = data.map((c: { name: string }) => c.name);
        backendOffline = false;
      } else if (error) {
        backendOffline = true;
      }
    } catch {
      backendOffline = true;
    }
  }

  const custom = getCustomCourses();
  return Array.from(
    new Set([...DEFAULT_COURSES, ...custom, ...localFileCourses, ...dbCourses]),
  ).sort();
}

export async function getNotes(): Promise<Note[]> {
  if (isCacheFresh(notesCache, notesCacheDegradedAt) && notesCache) return notesCache;

  const systemData = await fetchStaticJson<Note>('/data/notes.json');
  const customData = getCustomNotes();

  let supabaseData: Note[] = [];
  let cloudOk = !isSupabaseConfigured();
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await withSupabaseTimeout(
        supabase.from('notes').select('*'),
        4500,
      );
      if (!error && data) {
        supabaseData = data.map(n => ({
          ...(n as Note),
          githubUrl: n.github_url,
          videoUrl: n.video_url,
          videoUrls: n.video_urls,
        }));
        backendOffline = false;
        cloudOk = true;
      } else if (error) {
        console.warn('Supabase notes error:', error.message);
        backendOffline = true;
      }
    } catch (dbErr) {
      console.warn('Supabase notes fetch timed out/failed:', dbErr);
      backendOffline = true;
    }
  }

  // Custom local edits take precedence over static & stale cloud snapshots
  const merged = [
    ...systemData.map(n => ({ ...n, source: n.source || ('system' as const) })),
    ...supabaseData,
    ...customData,
  ];
  const unique = Array.from(new Map(merged.map(item => [item.id, item])).values());
  notesCache = unique;
  notesCacheDegradedAt = !cloudOk && isSupabaseConfigured() ? Date.now() : null;
  return unique;
}

export async function getBytes(): Promise<Byte[]> {
  if (isCacheFresh(bytesCache, bytesCacheDegradedAt) && bytesCache) return bytesCache;

  const systemData = await fetchStaticJson<Byte>('/data/bytes.json');
  const customData = getCustomBytes();

  let supabaseData: Byte[] = [];
  let cloudOk = !isSupabaseConfigured();
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await withSupabaseTimeout(
        supabase.from('bytes').select('*'),
        4500,
      );
      if (!error && data) {
        supabaseData = data.map(b => ({
          ...(b as Byte),
          videoUrl: b.video_url,
          videoUrls: b.video_urls || (b.video_url ? [b.video_url] : []),
          relatedQuestionIds: b.related_question_ids,
          githubUrl: b.github_url,
          sub_topic: b.sub_topic,
        }));
        backendOffline = false;
        cloudOk = true;
      } else if (error) {
        console.warn('Supabase bytes error:', error.message);
        backendOffline = true;
      }
    } catch (dbErr) {
      console.warn('Supabase bytes fetch timed out/failed:', dbErr);
      backendOffline = true;
    }
  }

  const merged = [
    ...systemData.map(b => ({
      ...b,
      videoUrls: b.videoUrls || (b.videoUrl ? [b.videoUrl] : []),
      source: b.source || ('system' as const),
    })),
    ...supabaseData.map(b => ({
      ...b,
      videoUrls: b.videoUrls || (b.videoUrl ? [b.videoUrl] : []),
    })),
    ...customData.map(b => ({
      ...b,
      videoUrls: b.videoUrls || (b.videoUrl ? [b.videoUrl] : []),
    })),
  ];
  const unique = Array.from(new Map(merged.map(item => [item.id, item])).values());
  bytesCache = unique;
  bytesCacheDegradedAt = !cloudOk && isSupabaseConfigured() ? Date.now() : null;
  return unique;
}

export async function getDocuments(): Promise<{ documents: StudyDocument[]; offline: boolean }> {
  if (!isSupabaseConfigured()) {
    backendOffline = true;
    return { documents: [], offline: true };
  }

  try {
    const { data, error } = await withSupabaseTimeout(
      supabase.from('documents').select('*').order('created_at', { ascending: false }),
      4500,
    );
    if (error) {
      console.warn('Supabase documents error:', error.message);
      backendOffline = true;
      return { documents: [], offline: true };
    }
    backendOffline = false;
    return { documents: (data || []) as StudyDocument[], offline: false };
  } catch (err) {
    console.warn('Supabase documents request timed out/failed:', err);
    backendOffline = true;
    return { documents: [], offline: true };
  }
}
