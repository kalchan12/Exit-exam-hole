import { Note, Question, Byte } from './dataLoader';
import { parseQuestionsFromMarkdown, parseQuestionsFromJson } from './parsers';
import {
  normalizeAndValidateGitHubUrl,
  resolveMarkdownImageUrl,
} from './sanitizeUrl';

function extractTitleFromMarkdown(md: string): string {
  const match = md.match(/^#\s+(.+)$/m);
  return match ? match[1].trim() : 'Untitled Note';
}

function extractImagesFromMarkdown(md: string, sourceUrl?: string): string[] {
  const images: string[] = [];
  const regex = /!\[.*?\]\((.*?)\)/g;
  let match;
  while ((match = regex.exec(md)) !== null) {
    const safeUrl = resolveMarkdownImageUrl(match[1], sourceUrl);
    if (safeUrl) {
      images.push(safeUrl);
    }
  }
  return images;
}

const CACHE_PREFIX = 'gh_cache_';
const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

interface CacheEntry {
  content: string;
  timestamp: number;
}

function getStorageSafe(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

async function fetchWithCache(url: string, forceRefresh = false): Promise<{ content: string; fetchUrl: string }> {
  const fetchUrl = normalizeAndValidateGitHubUrl(url);
  const cacheKey = `${CACHE_PREFIX}${fetchUrl}`;
  const storage = getStorageSafe();

  if (!forceRefresh && storage) {
    try {
      const cached = storage.getItem(cacheKey);
      if (cached) {
        const entry: CacheEntry = JSON.parse(cached);
        if (entry && typeof entry.content === 'string' && Date.now() - entry.timestamp < CACHE_TTL) {
          return { content: entry.content, fetchUrl };
        }
      }
    } catch {
      try {
        storage.removeItem(cacheKey);
      } catch {
        /* ignore */
      }
    }
  }

  const res = await fetch(fetchUrl);
  if (!res.ok) {
    throw new Error(`Failed to fetch from GitHub (${res.status} ${res.statusText})`);
  }

  const content = await res.text();
  if (storage) {
    try {
      const newEntry: CacheEntry = { content, timestamp: Date.now() };
      storage.setItem(cacheKey, JSON.stringify(newEntry));
    } catch {
      // Ignore QuotaExceededError or private-browsing storage limits
    }
  }
  return { content, fetchUrl };
}

/**
 * Fetches a raw Markdown file from a validated GitHub URL and normalizes it into a Note object.
 */
export async function fetchGitHubNote(
  url: string,
  course: string = 'General',
  forceRefresh = false,
): Promise<Note> {
  const { content: markdown, fetchUrl } = await fetchWithCache(url, forceRefresh);
  const title = extractTitleFromMarkdown(markdown);
  const images = extractImagesFromMarkdown(markdown, fetchUrl);

  return {
    id: `gh_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
    topic: course,
    course,
    title,
    body: markdown,
    images,
    source: 'GitHub',
    links: [url],
  };
}

/**
 * Fetches a raw Markdown or JSON file from a validated GitHub URL and parses Questions.
 */
export async function fetchGitHubQuestions(
  url: string,
  course: string = 'General',
  forceRefresh = false,
): Promise<Question[]> {
  const { content, fetchUrl } = await fetchWithCache(url, forceRefresh);
  if (fetchUrl.toLowerCase().split('?')[0].endsWith('.json')) {
    return parseQuestionsFromJson(content, 'GitHub', course);
  }
  return parseQuestionsFromMarkdown(content, course, 'GitHub');
}

/**
 * Clears all GitHub-related cache entries from localStorage.
 */
export function clearGitHubCache(): void {
  const storage = getStorageSafe();
  if (!storage) return;

  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key && key.startsWith(CACHE_PREFIX)) {
      keys.push(key);
    }
  }
  keys.forEach(k => storage.removeItem(k));
}

/**
 * Fetches a raw Markdown file from a validated GitHub URL and normalizes it into a Byte object.
 */
export async function fetchGitHubByte(
  url: string,
  course: string = 'General',
  forceRefresh = false,
): Promise<Byte> {
  const { content: markdown, fetchUrl } = await fetchWithCache(url, forceRefresh);
  const images = extractImagesFromMarkdown(markdown, fetchUrl);
  const title = extractTitleFromMarkdown(markdown);

  return {
    id: `gh_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
    topic: course,
    title: title === 'Untitled Note' ? 'Untitled Byte' : title,
    content: markdown,
    images,
    source: 'GitHub',
    githubUrl: url,
    date: new Date().toISOString(),
  };
}
