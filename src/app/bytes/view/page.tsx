'use client';

import { Suspense, useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import Link from 'next/link';
import { getBytes, getQuestions, type Byte, type Question } from '@/lib/dataLoader';
import { fetchGitHubByte } from '@/lib/githubFetcher';
import {
  getProgress,
  recordByteCompleted,
  recordQuestionAttempt,
  syncProgressToRemote,
} from '@/lib/progressManager';
import { useAuth } from '@/components/AuthProvider';
import { formatDate } from '@/lib/utils';
import {
  normalizeYouTubeEmbedUrl,
  resolveMarkdownImageUrl,
  toSafeHref,
  toSafeImageUrl,
} from '@/lib/sanitizeUrl';
import { PageSkeleton } from '@/components/ui/LoadingSkeleton';
import { ChevronLeft, ChevronRight, CheckCircle, HelpCircle, Check, X } from 'lucide-react';

function ByteViewContent() {
  const searchParams = useSearchParams();
  const id = searchParams.get('id');
  const router = useRouter();
  const { user } = useAuth();

  const [byte, setByte] = useState<Byte | null>(null);
  const [allBytes, setAllBytes] = useState<Byte[]>([]);
  const [relatedQuestions, setRelatedQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCompleted, setIsCompleted] = useState(false);

  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setSelectedAnswers({});
    setRelatedQuestions([]);
    setIsCompleted(false);

    async function loadData() {
      const bytes = await getBytes();
      if (cancelled) return;

      const sorted = [...bytes].sort((a, b) => {
        const dateA = a.date ? new Date(a.date).getTime() : 0;
        const dateB = b.date ? new Date(b.date).getTime() : 0;
        return dateB - dateA;
      });
      setAllBytes(sorted);
      let current = sorted.find(b => b.id === id);

      if (current && !current.content && current.githubUrl) {
        try {
          const fresh = await fetchGitHubByte(current.githubUrl, current.topic);
          current = { ...current, content: fresh.content || '', images: fresh.images };
        } catch (e) {
          console.error('Failed to auto-fetch GitHub byte:', e);
        }
      }
      if (cancelled) return;

      setByte(current || null);
      if (id) {
        const state = getProgress();
        setIsCompleted(Boolean(state.completedBytes?.[id]));
      }
      if (current && current.relatedQuestionIds && current.relatedQuestionIds.length > 0) {
        const allQuestions = await getQuestions();
        if (!cancelled) {
          setRelatedQuestions(allQuestions.filter(q => current.relatedQuestionIds!.includes(q.id)));
        }
      }
      setLoading(false);
    }
    loadData();

    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="animate-pulse space-y-6 max-w-3xl mx-auto py-4">
        <div className="h-8 bg-surface-container-highest w-24 rounded-lg" />
        <div className="h-10 bg-surface-container-highest rounded-xl w-3/4" />
        <div className="h-48 bg-surface-container-highest rounded-xl w-full" />
      </div>
    );
  }

  if (!byte) {
    return (
      <div className="max-w-3xl mx-auto text-center py-20">
        <h2 className="text-headline-2xl font-bold text-on-surface mb-4">Byte not found</h2>
        <button onClick={() => router.push('/bytes')} className="btn-primary">
          Return to Bytes
        </button>
      </div>
    );
  }

  const siblingBytes = allBytes.filter(
    b => b.topic === byte.topic && (b.sub_topic || 'General') === (byte.sub_topic || 'General'),
  );
  const navPool = siblingBytes.length > 0 ? siblingBytes : allBytes;
  const currentIndex = navPool.findIndex(b => b.id === id);
  const prevByte = currentIndex > 0 ? navPool[currentIndex - 1] : null;
  const nextByte = currentIndex >= 0 && currentIndex < navPool.length - 1 ? navPool[currentIndex + 1] : null;

  const rawVideos =
    byte.videoUrls && byte.videoUrls.length > 0
      ? byte.videoUrls
      : byte.videoUrl
        ? [byte.videoUrl]
        : [];
  const safeVideos = rawVideos
    .map(v => normalizeYouTubeEmbedUrl(v))
    .filter((v): v is string => Boolean(v));
  const extraImages = (byte.images || [])
    .filter(img => !byte.content.includes(img))
    .map(img => toSafeImageUrl(img))
    .filter((img): img is string => Boolean(img));

  return (
    <div className="max-w-7xl mx-auto pb-20 py-4">
      <Link
        href={`/bytes?subject=${encodeURIComponent(byte.topic)}${
          byte.sub_topic ? `&sub=${encodeURIComponent(byte.sub_topic)}` : ''
        }`}
        className="inline-flex items-center gap-2 text-label-sm text-on-surface-variant hover:text-primary transition-colors mb-6"
      >
        <ChevronLeft className="w-4 h-4" />
        Back to Learning Bytes
      </Link>

      <div className="card overflow-hidden">
        {/* Header */}
        <div className="relative bg-surface-container p-8 sm:p-10 border-b border-outline-variant">
          <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none">
            <svg
              className="w-48 h-48 text-primary"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <div className="relative z-10">
            <div className="flex flex-wrap items-center gap-3 mb-4">
              <span className="badge-source text-label-xs font-bold tracking-wider">
                {byte.topic}
              </span>
              <span className="text-label-xs text-on-surface-variant">
                {formatDate(byte.date) || 'Undated'}
              </span>
            </div>
            <h1 className="text-headline-2xl sm:text-headline-3xl font-bold text-on-surface leading-tight">
              {byte.title}
            </h1>
          </div>
        </div>

        {/* Text Content */}
        <div className="p-8 sm:p-10">
          <div className="prose max-w-none text-on-surface leading-relaxed prose-headings:text-on-surface prose-p:text-on-surface prose-strong:text-primary prose-code:text-secondary prose-pre:bg-surface-container prose-pre:border prose-pre:border-outline-variant prose-a:text-primary">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                img: ({ src, alt, ...props }) => {
                  const resolved =
                    typeof src === 'string'
                      ? resolveMarkdownImageUrl(src, byte.githubUrl)
                      : null;
                  if (!resolved) return null;
                  return (
                    <img
                      {...props}
                      src={resolved}
                      alt={alt || 'Byte diagram'}
                      className="rounded-xl border border-outline-variant max-h-96 object-contain shadow-sm my-4"
                    />
                  );
                },
                a: ({ href, children, ...props }) => (
                  <a
                    {...props}
                    href={toSafeHref(href)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {children}
                  </a>
                ),
              }}
            >
              {byte.content}
            </ReactMarkdown>
          </div>

          {/* Media */}
          {(safeVideos.length > 0 || extraImages.length > 0) && (
            <div className="my-8 space-y-6">
              {safeVideos.map((url, idx) => (
                <div
                  key={idx}
                  className="aspect-video rounded-xl overflow-hidden shadow-sm border border-outline-variant bg-black"
                >
                  <iframe
                    src={url}
                    className="w-full h-full"
                    sandbox="allow-scripts allow-same-origin allow-presentation"
                    allowFullScreen
                    title={`Video Embed ${idx + 1}`}
                  />
                </div>
              ))}
              {extraImages.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {extraImages.map((img, i) => (
                    <img
                      key={i}
                      src={img}
                      alt={`Media ${i + 1}`}
                      className="rounded-xl border border-outline-variant w-full object-cover shadow-sm"
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Reinforcement Questions */}
          {relatedQuestions.length > 0 && (
            <div className="mt-10 bg-surface-container border border-outline-variant rounded-xl p-6 sm:p-8">
              <h3 className="text-headline-xl-mobile font-bold text-on-surface mb-6 flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-primary" />
                Check Your Understanding
              </h3>

              <div className="space-y-8">
                {relatedQuestions.map((q, qIndex) => {
                  const isAnswered = selectedAnswers[q.id] !== undefined;
                  const isCorrect = selectedAnswers[q.id] === q.answer;
                  return (
                    <div key={q.id} className="card p-5">
                      <div className="text-body-base text-on-surface font-medium mb-4 prose prose-sm max-w-none prose-p:text-on-surface">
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
                                  alt={alt || 'Question diagram'}
                                  className="max-w-full sm:max-w-md h-auto rounded-xl mx-auto my-4 border border-outline-variant shadow-sm"
                                />
                              );
                            },
                          }}
                        >
                          {`${qIndex + 1}. ${q.question}`}
                        </ReactMarkdown>
                      </div>
                      <div className="space-y-3">
                        {q.options.map((option, oIndex) => {
                          const isSelected = selectedAnswers[q.id] === option;
                          const isSuccess = isAnswered && option === q.answer;
                          const isFail = isAnswered && isSelected && !isCorrect;
                          let containerClass =
                            'w-full text-left px-4 py-3 rounded-lg border transition-all duration-200 flex items-center justify-between ';
                          if (!isAnswered) {
                            containerClass +=
                              'border-outline-variant hover:border-primary-fixed-dim hover:bg-surface-container-high bg-surface-container-lowest text-on-surface';
                          } else if (isSuccess) {
                            containerClass +=
                              'border-secondary bg-secondary-fixed-dim/10 text-secondary font-medium';
                          } else if (isFail) {
                            containerClass +=
                              'border-error bg-error-container/20 text-error';
                          } else {
                            containerClass +=
                              'border-outline-variant opacity-50 bg-surface-container text-on-surface-variant';
                          }
                          return (
                            <button
                              key={oIndex}
                              disabled={isAnswered}
                              onClick={() => {
                                setSelectedAnswers(prev => ({ ...prev, [q.id]: option }));
                                const right = option === q.answer;
                                recordQuestionAttempt(q.id, right, q.topic);
                                if (user) syncProgressToRemote(user.id);
                              }}
                              className={containerClass}
                            >
                              <span>
                                {String.fromCharCode(65 + oIndex)}.{' '}
                                {option.replace(/^[A-Z]\)\s?/, '')}
                              </span>
                              {isSuccess && <Check className="w-5 h-5 text-secondary shrink-0" />}
                              {isFail && <X className="w-5 h-5 text-error shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                      {isAnswered && (
                        <div
                          className={`mt-4 p-4 rounded-lg text-label-sm ${
                            isCorrect
                              ? 'bg-secondary-fixed-dim/10 text-secondary'
                              : 'bg-error-container/20 text-error'
                          }`}
                        >
                          <strong className="block mb-1">
                            {isCorrect ? 'Correct!' : 'Incorrect.'}
                          </strong>
                          <div className="prose prose-sm max-w-none">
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
                                      alt={alt || 'Explanation diagram'}
                                      className="max-w-full sm:max-w-md h-auto rounded-xl mx-auto my-4 border border-outline-variant shadow-sm"
                                    />
                                  );
                                },
                              }}
                            >
                              {q.explanation}
                            </ReactMarkdown>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Byte Completion */}
      <div className="mt-6 flex flex-col items-center justify-center p-8 rounded-xl bg-surface-container border border-outline-variant text-center relative overflow-hidden">
        {isCompleted ? (
          <div className="flex flex-col items-center animate-in fade-in zoom-in duration-500">
            <div className="w-14 h-14 rounded-xl bg-secondary-fixed-dim/30 flex items-center justify-center mb-4 border border-secondary/30">
              <CheckCircle className="w-7 h-7 text-secondary" />
            </div>
            <h3 className="text-headline-xl-mobile font-bold text-on-surface mb-2">
              Byte Mastered!
            </h3>
            <p className="text-body-base text-on-surface-variant max-w-xs">
              Great work! +5 XP earned for completing this byte.
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <h3 className="text-headline-xl-mobile font-bold text-on-surface mb-2">
              Finished Reading?
            </h3>
            <p className="text-body-base text-on-surface-variant mb-6 max-w-sm">
              Mark this byte completed to earn +5 XP and track your mastery.
            </p>
            <button
              onClick={() => {
                if (!id) return;
                recordByteCompleted(id);
                setIsCompleted(true);
                if (user) syncProgressToRemote(user.id);
              }}
              className="btn-primary inline-flex items-center gap-2"
            >
              <CheckCircle className="w-4 h-4" />
              Mark as Completed
            </button>
          </div>
        )}
      </div>

      {(prevByte || nextByte) && (
        <div className="mt-6 flex items-center justify-between gap-4">
          {prevByte ? (
            <button
              onClick={() => router.push(`/bytes/view?id=${encodeURIComponent(prevByte.id)}`)}
              className="btn-secondary inline-flex items-center gap-2 text-label-sm"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous Byte
            </button>
          ) : (
            <div />
          )}
          {nextByte && (
            <button
              onClick={() => router.push(`/bytes/view?id=${encodeURIComponent(nextByte.id)}`)}
              className="btn-primary inline-flex items-center gap-2 text-label-sm"
            >
              Next Byte
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function ByteViewPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ByteViewContent />
    </Suspense>
  );
}
