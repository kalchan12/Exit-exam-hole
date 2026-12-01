import { normalizeYouTubeEmbedUrl } from './sanitizeUrl';

/**
 * Unbiased Fisher-Yates (Knuth) array shuffle returning a new array.
 */
export function shuffleArray<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Formats an ISO/date string for display, returning empty string on invalid dates.
 */
export function formatDate(dateStr?: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * Formats a byte count into human-readable B / KB / MB string.
 */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Extracts a leading chapter/module number from a title for natural sorting.
 */
export function extractChapterNum(title: string): number {
  const match = title.match(/\b(\d+)\b/);
  return match ? parseInt(match[1], 10) : 9999;
}

/**
 * Normalizes a YouTube URL to a safe embed URL, throwing a descriptive error if invalid.
 */
export function normalizeVideoUrlOrThrow(rawUrl: string): string {
  const embed = normalizeYouTubeEmbedUrl(rawUrl);
  if (!embed) {
    throw new Error('Please enter a valid YouTube URL (youtube.com or youtu.be).');
  }
  return embed;
}
