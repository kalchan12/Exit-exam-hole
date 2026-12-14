'use client';

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { resolveMarkdownImageUrl, toSafeHref, toSafeImageUrl } from '@/lib/sanitizeUrl';

interface SafeMarkdownProps {
  content: string;
  sourceGitHubUrl?: string;
  imgClassName?: string;
  imgAltFallback?: string;
  paragraphClassName?: string;
}

export default function SafeMarkdown({
  content,
  sourceGitHubUrl,
  imgClassName = 'max-w-full sm:max-w-md h-auto rounded-xl mx-auto my-4 border border-outline-variant shadow-sm',
  imgAltFallback = 'Diagram',
  paragraphClassName,
}: SafeMarkdownProps) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        img: ({ src, alt, ...props }) => {
          const rawSrc = typeof src === 'string' ? src : undefined;
          const safeSrc = sourceGitHubUrl
            ? rawSrc
              ? resolveMarkdownImageUrl(rawSrc, sourceGitHubUrl)
              : null
            : toSafeImageUrl(rawSrc);
          if (!safeSrc) return null;
          return (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              {...props}
              src={safeSrc}
              alt={alt || imgAltFallback}
              className={imgClassName}
            />
          );
        },
        a: ({ href, children, ...props }) => (
          <a {...props} href={toSafeHref(href)} target="_blank" rel="noopener noreferrer">
            {children}
          </a>
        ),
        ...(paragraphClassName
          ? {
              p: ({ children }) => <p className={paragraphClassName}>{children}</p>,
            }
          : {}),
      }}
    >
      {content}
    </ReactMarkdown>
  );
}
