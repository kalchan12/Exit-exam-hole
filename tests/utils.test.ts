import { describe, expect, test } from 'bun:test';
import {
  extractChapterNum,
  formatDate,
  formatFileSize,
  getSafeImageExtension,
  normalizeVideoUrlOrThrow,
  shuffleArray,
  validateAvatarFile,
} from '../src/lib/utils';

describe('shared formatting and collection utilities', () => {
  test('shuffleArray preserves elements without mutating input', () => {
    const original = [1, 2, 3, 4, 5];
    const shuffled = shuffleArray(original);
    expect(original).toEqual([1, 2, 3, 4, 5]);
    expect([...shuffled].sort((a, b) => a - b)).toEqual(original);
  });

  test('formatDate handles empty and invalid strings safely', () => {
    expect(formatDate(undefined)).toBe('');
    expect(formatDate('not-a-date')).toBe('');
    expect(formatDate('2026-12-01T00:00:00Z')).toContain('2026');
  });

  test('formatFileSize formats bytes, KB, and MB cleanly', () => {
    expect(formatFileSize(0)).toBe('0 B');
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(1536)).toBe('1.5 KB');
    expect(formatFileSize(2 * 1024 * 1024)).toBe('2.0 MB');
  });

  test('extractChapterNum extracts numeric prefixes and falls back to 9999', () => {
    expect(extractChapterNum('Chapter 3: Trees')).toBe(3);
    expect(extractChapterNum('Introduction')).toBe(9999);
  });

  test('normalizeVideoUrlOrThrow validates YouTube URLs and rejects invalid ones', () => {
    expect(normalizeVideoUrlOrThrow('https://youtu.be/dQw4w9WgXcQ')).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    );
    expect(() => normalizeVideoUrlOrThrow('https://evil.example/video')).toThrow();
  });

  test('validateAvatarFile and getSafeImageExtension enforce image type and size limits', () => {
    const png = new File(['abc'], 'avatar.png', { type: 'image/png' });
    expect(validateAvatarFile(png)).toBeNull();
    expect(getSafeImageExtension(png)).toBe('png');

    const webp = new File(['abc'], 'avatar.webp', { type: 'image/webp' });
    expect(getSafeImageExtension(webp)).toBe('webp');

    const svg = new File(['<svg/>'], 'evil.svg', { type: 'image/svg+xml' });
    expect(validateAvatarFile(svg)).toContain('PNG, JPEG, or WebP');

    const tooBig = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'big.jpg', {
      type: 'image/jpeg',
    });
    expect(validateAvatarFile(tooBig)).toContain('2MB');
  });
});
