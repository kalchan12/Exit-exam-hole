/**
 * URL validation & sanitization helpers for external links, media embeds,
 * images, and GitHub raw content imports.
 */

const SAFE_HTTP_PROTOCOLS = new Set(['https:', 'http:']);
const ALLOWED_GITHUB_HOSTS = new Set(['github.com', 'www.github.com', 'raw.githubusercontent.com']);
const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

/**
 * Returns true if the URL uses http/https, or optionally a safe root-relative path (e.g. /assets/...).
 */
export function isSafeHttpUrl(
  rawUrl: string | undefined | null,
  options: { allowRelative?: boolean } = {},
): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;

  if (options.allowRelative && trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return true;
  }

  try {
    const parsed = new URL(trimmed);
    return SAFE_HTTP_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

/**
 * Sanitizes an external href for `<a href={...}>`, returning fallback ('#') on unsafe schemes.
 */
export function toSafeHref(
  rawUrl: string | undefined | null,
  fallback = '#',
  allowRelative = false,
): string {
  if (!rawUrl || typeof rawUrl !== 'string') return fallback;
  const trimmed = rawUrl.trim();
  return isSafeHttpUrl(trimmed, { allowRelative }) ? trimmed : fallback;
}

/**
 * Sanitizes an `<img src>` URL (allows http/https and safe root-relative paths like /assets/...).
 */
export function toSafeImageUrl(rawUrl: string | undefined | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  return isSafeHttpUrl(trimmed, { allowRelative: true }) ? trimmed : null;
}

/**
 * Normalizes a YouTube URL to a safe `https://www.youtube-nocookie.com/embed/<id>` URL.
 * Returns null for invalid URLs or non-YouTube domains so untrusted origins cannot be iframed.
 */
export function normalizeYouTubeEmbedUrl(rawUrl: string | undefined | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(withScheme);
    if (!SAFE_HTTP_PROTOCOLS.has(parsed.protocol)) return null;
    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_YOUTUBE_HOSTS.has(host)) return null;

    let videoId = '';
    if (host === 'youtu.be') {
      videoId = parsed.pathname.split('/').filter(Boolean)[0] || '';
    } else if (parsed.pathname.startsWith('/embed/')) {
      videoId = parsed.pathname.split('/')[2] || '';
    } else if (parsed.pathname.startsWith('/shorts/')) {
      videoId = parsed.pathname.split('/')[2] || '';
    } else {
      videoId = parsed.searchParams.get('v') || '';
    }

    if (!/^[A-Za-z0-9_-]{6,20}$/.test(videoId)) {
      return null;
    }

    return `https://www.youtube-nocookie.com/embed/${videoId}`;
  } catch {
    return null;
  }
}

/**
 * Validates that a URL points to GitHub (`github.com` or `raw.githubusercontent.com`)
 * over HTTPS and normalizes `/blob/` URLs to raw.githubusercontent.com.
 */
export function normalizeAndValidateGitHubUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Invalid GitHub URL format.');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('GitHub URLs must use HTTPS.');
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_GITHUB_HOSTS.has(host)) {
    throw new Error('Only github.com and raw.githubusercontent.com URLs are allowed.');
  }

  if (host === 'raw.githubusercontent.com') {
    return parsed.toString();
  }

  // Convert https://github.com/<owner>/<repo>/blob/<branch>/<path> -> raw.githubusercontent.com
  const parts = parsed.pathname.split('/').filter(Boolean);
  if (parts.length >= 5 && (parts[2] === 'blob' || parts[2] === 'raw')) {
    const [owner, repo, , ...rest] = parts;
    return `https://raw.githubusercontent.com/${owner}/${repo}/${rest.join('/')}`;
  }

  return parsed.toString();
}

/**
 * Resolves relative markdown image paths against a raw GitHub base URL and validates the result.
 */
export function resolveMarkdownImageUrl(
  rawImgUrl: string,
  sourceGitHubUrl?: string,
): string | null {
  const trimmed = rawImgUrl.trim();
  if (!trimmed) return null;

  if (isSafeHttpUrl(trimmed, { allowRelative: true })) {
    return trimmed;
  }

  if (sourceGitHubUrl) {
    try {
      const normalizedBase = normalizeAndValidateGitHubUrl(sourceGitHubUrl);
      const resolved = new URL(trimmed, normalizedBase);
      if (SAFE_HTTP_PROTOCOLS.has(resolved.protocol)) {
        return resolved.toString();
      }
    } catch {
      return null;
    }
  }

  return null;
}
