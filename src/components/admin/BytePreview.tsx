'use client';

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { normalizeYouTubeEmbedUrl, toSafeHref, toSafeImageUrl } from '@/lib/sanitizeUrl';

interface BytePreviewData {
  topic?: string;
  sub_topic?: string;
  major?: string;
  title?: string;
  content?: string;
  videoUrls?: string[];
  videoUrl?: string;
  images?: string[];
}

interface BytePreviewProps {
  previewData: BytePreviewData;
  isFetching: boolean;
  onEdit: () => void;
  onPublish: () => void;
}

export default function BytePreview({
  previewData,
  isFetching,
  onEdit,
  onPublish,
}: BytePreviewProps) {
  const rawVideos =
    previewData.videoUrls && previewData.videoUrls.length > 0
      ? previewData.videoUrls
      : previewData.videoUrl
        ? [previewData.videoUrl]
        : [];
  const safeVideos = rawVideos
    .map(v => normalizeYouTubeEmbedUrl(v))
    .filter((v): v is string => Boolean(v));
  const extraImages = (previewData.images || [])
    .filter(img => !(previewData.content || '').includes(img))
    .map(img => toSafeImageUrl(img))
    .filter((img): img is string => Boolean(img));

  return (
    <div className="space-y-6 animate-in fade-in zoom-in-95 duration-300">
      <div className="card p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-on-surface font-bold text-headline-xl-mobile">
            Inspect Lesson Preview
          </h3>
          <p className="text-on-surface-variant text-label-sm">
            Review how this learning byte will render for students.
          </p>
        </div>
        <button type="button" onClick={onEdit} className="btn-secondary text-label-xs">
          Edit Fields
        </button>
      </div>

      <div className="card overflow-hidden">
        <div className="bg-surface-container p-8 border-b border-outline-variant">
          <div className="flex flex-wrap items-center gap-2.5 mb-4">
            <span className="badge-source">{previewData.topic}</span>
            {previewData.sub_topic && (
              <span className="badge bg-surface-container-highest text-on-surface-variant">
                {previewData.sub_topic}
              </span>
            )}
            <span className="badge bg-secondary-container text-on-secondary-container">
              {previewData.major || 'Both'}
            </span>
            <span className="text-on-surface-variant text-label-xs ml-auto">Preview</span>
          </div>
          <h1 className="text-headline-2xl font-bold text-on-surface leading-tight">
            {previewData.title}
          </h1>
        </div>

        <div className="p-8 space-y-6">
          {safeVideos.map((url, index) => (
            <div
              key={index}
              className="aspect-video rounded-xl overflow-hidden shadow-sm border border-outline-variant bg-black max-w-2xl mx-auto"
            >
              <iframe
                src={url}
                className="w-full h-full"
                sandbox="allow-scripts allow-same-origin allow-presentation"
                allowFullScreen
                title={`Video Preview ${index + 1}`}
              />
            </div>
          ))}

          <div className="prose max-w-none text-on-surface leading-relaxed prose-headings:text-on-surface prose-p:text-on-surface prose-strong:text-primary prose-code:text-secondary">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                img: ({ src, alt, ...props }) => {
                  const safeSrc = toSafeImageUrl(typeof src === 'string' ? src : undefined);
                  if (!safeSrc) return null;
                  return (
                    <img
                      {...props}
                      src={safeSrc}
                      alt={alt || 'Preview diagram'}
                      className="rounded-xl border border-outline-variant max-h-96 object-contain"
                    />
                  );
                },
                a: ({ href, children, ...props }) => (
                  <a {...props} href={toSafeHref(href)} target="_blank" rel="noopener noreferrer">
                    {children}
                  </a>
                ),
              }}
            >
              {previewData.content || ''}
            </ReactMarkdown>
          </div>

          {extraImages.length > 0 && (
            <div className="mt-8 space-y-4">
              <span className="label-text">Extracted Media Assets</span>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {extraImages.map((img, i) => (
                  <img
                    key={i}
                    src={img}
                    alt={`Asset ${i + 1}`}
                    className="rounded-xl border border-outline-variant w-full object-cover shadow-sm"
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-end gap-3">
        <button type="button" onClick={onEdit} className="btn-secondary">
          Edit Details
        </button>
        <button type="button" onClick={onPublish} disabled={isFetching} className="btn-primary">
          {isFetching ? 'Saving...' : 'Publish Byte'}
        </button>
      </div>
    </div>
  );
}
