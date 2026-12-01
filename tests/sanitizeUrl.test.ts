import { describe, expect, test } from 'bun:test';
import {
  isSafeHttpUrl,
  toSafeHref,
  toSafeImageUrl,
  normalizeYouTubeEmbedUrl,
  normalizeAndValidateGitHubUrl,
  resolveMarkdownImageUrl,
} from '../src/lib/sanitizeUrl';

describe('sanitizeUrl helpers', () => {
  test('blocks javascript: and data: URIs', () => {
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(toSafeHref('javascript:alert(1)')).toBe('#');
    expect(toSafeImageUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(toSafeImageUrl('/assets/q100_nand_gate.png')).toBe('/assets/q100_nand_gate.png');
    expect(toSafeImageUrl('//evil.com/x.png')).toBeNull();
  });

  test('normalizes YouTube URLs safely without throwing on missing scheme', () => {
    expect(normalizeYouTubeEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    );
    expect(normalizeYouTubeEmbedUrl('youtube.com/watch?v=dQw4w9WgXcQ')).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    );
    expect(normalizeYouTubeEmbedUrl('https://youtu.be/dQw4w9WgXcQ?t=10')).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    );
    expect(normalizeYouTubeEmbedUrl('https://evil.com/embed/123456')).toBeNull();
    expect(normalizeYouTubeEmbedUrl('not a valid url')).toBeNull();
  });

  test('validates and normalizes GitHub URLs strictly over HTTPS', () => {
    expect(
      normalizeAndValidateGitHubUrl('https://github.com/user/repo/blob/main/notes/ch1.md'),
    ).toBe('https://raw.githubusercontent.com/user/repo/main/notes/ch1.md');
    expect(() =>
      normalizeAndValidateGitHubUrl('http://github.com/user/repo/blob/main/notes/ch1.md'),
    ).toThrow();
    expect(() => normalizeAndValidateGitHubUrl('https://example.com/file.md')).toThrow();
  });

  test('resolves relative markdown images against GitHub raw base', () => {
    expect(
      resolveMarkdownImageUrl(
        './diagram.png',
        'https://github.com/user/repo/blob/main/notes/ch1.md',
      ),
    ).toBe('https://raw.githubusercontent.com/user/repo/main/notes/diagram.png');
  });
});
