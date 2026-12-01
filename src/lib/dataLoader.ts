import { supabase, isSupabaseConfigured, withSupabaseTimeout } from './supabaseClient';
import { shuffleArray } from './utils';
import {
  DEFAULT_COURSES,
  DEPARTMENT_SOURCES,
  getDepartmentFromSource,
} from './constants/departments';

export { DEFAULT_COURSES, DEPARTMENT_SOURCES, getDepartmentFromSource };

// --- Types ---

export interface Question {
  id: string;
  question: string;
  options: string[];
  answer: string;
  explanation: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  source: string;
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

let questionsCache: Question[] | null = null;
let notesCache: Note[] | null = null;
let bytesCache: Byte[] | null = null;
let backendOffline = !isSupabaseConfigured();

const LOCAL_STORAGE_NOTES_KEY = 'cs_prep_custom_notes';
const LOCAL_STORAGE_BYTES_KEY = 'cs_prep_custom_bytes';
const LOCAL_STORAGE_COURSES_KEY = 'cs_prep_custom_courses';

export function isBackendOffline(): boolean {
  return backendOffline || !isSupabaseConfigured();
}

export function invalidateQuestionsCache(): void {
  questionsCache = null;
}

export function invalidateNotesCache(): void {
  notesCache = null;
}

export function invalidateBytesCache(): void {
  bytesCache = null;
}

export function invalidateAllContentCaches(): void {
  questionsCache = null;
  notesCache = null;
  bytesCache = null;
}

function normalizeQuestionRow(q: Record<string, unknown>): Question {
  const diffRaw = typeof q.difficulty === 'string' ? q.difficulty.toLowerCase() : 'medium';
  const difficulty: 'easy' | 'medium' | 'hard' =
    diffRaw === 'easy' || diffRaw === 'hard' ? diffRaw : 'medium';

  return {
    id: String(q.id || ''),
    question: String(q.question || ''),
    options: Array.isArray(q.options) ? q.options.map(String) : [],
    answer: String(q.answer || ''),
    explanation: String(q.explanation || ''),
    topic: String(q.topic || 'General'),
    difficulty,
    source: String(q.source || 'Manual'),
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
  if (questionsCache) return questionsCache;

  const [staticRaw, remote] = await Promise.all([
    fetchStaticJson<Record<string, unknown>>('/data/questions.json'),
    fetchAllSupabaseQuestions(),
  ]);

  const staticQuestions = staticRaw.map(normalizeQuestionRow);
  const merged = [...staticQuestions, ...remote.rows];
  const unique = Array.from(new Map(merged.map(item => [item.id, item])).values());

  // Cache results so repeated navigation is instant; UI can call invalidateQuestionsCache() to retry cloud
  questionsCache = unique;
  return unique;
}

export async function getTopics(): Promise<Topic[]> {
  const questions = await getQuestions();
  const topicSet = new Set(questions.map(q => q.topic));
  return Array.from(topicSet).sort();
}

export async function getQuestionsByFilter(filters: {
  topic?: string;
  difficulty?: string;
  source?: string;
}): Promise<Question[]> {
  let questions = await getQuestions();

  if (filters.topic && filters.topic !== 'all') {
    questions = questions.filter(q => q.topic === filters.topic);
  }
  if (filters.difficulty && filters.difficulty !== 'all') {
    questions = questions.filter(q => q.difficulty === filters.difficulty);
  }
  if (filters.source && filters.source !== 'all') {
    questions = questions.filter(q => q.source === filters.source);
  }

  return questions;
}

export async function getRandomQuestions(count: number): Promise<Question[]> {
  const questions = await getQuestions();
  return shuffleArray(questions).slice(0, count);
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
  if (notesCache) return notesCache;

  const systemData = await fetchStaticJson<Note>('/data/notes.json');
  const customData = getCustomNotes();

  let supabaseData: Note[] = [];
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
  return unique;
}

export async function getBytes(): Promise<Byte[]> {
  if (bytesCache) return bytesCache;

  const systemData = await fetchStaticJson<Byte>('/data/bytes.json');
  const customData = getCustomBytes();

  let supabaseData: Byte[] = [];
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

export async function getNotesByTopic(topic: string): Promise<Note[]> {
  const notes = await getNotes();
  if (topic === 'all') return notes;
  return notes.filter(n => n.topic === topic);
}

export async function getBytesByTopic(topic: string): Promise<Byte[]> {
  const bytes = await getBytes();
  if (topic === 'all') return bytes;
  return bytes.filter(b => b.topic === topic);
}
