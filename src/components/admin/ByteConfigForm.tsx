'use client';

import VideoUrlManager from '@/components/admin/VideoUrlManager';
import MajorSelect, { type AdminMajor } from '@/components/admin/MajorSelect';

type SourceType = 'github' | 'video' | 'manual';

interface ByteConfigFormProps {
  selectedCourse: string;
  title: string;
  subTopic: string;
  major: AdminMajor;
  sourceType: SourceType;
  githubUrl: string;
  manualContent: string;
  videoUrls: string[];
  newVideoUrl: string;
  relatedQuestionIdsText?: string;
  existingSubTopics: string[];
  isFetching: boolean;
  onTitleChange: (value: string) => void;
  onSubTopicChange: (value: string) => void;
  onMajorChange: (value: AdminMajor) => void;
  onSourceTypeChange: (value: SourceType) => void;
  onGithubUrlChange: (value: string) => void;
  onManualContentChange: (value: string) => void;
  onNewVideoUrlChange: (value: string) => void;
  onRelatedQuestionIdsTextChange?: (value: string) => void;
  onAddVideoUrl: () => void;
  onRemoveVideoUrl: (index: number) => void;
  onBack: () => void;
  onVerifyAndPreview: () => void;
}

export default function ByteConfigForm({
  selectedCourse,
  title,
  subTopic,
  major,
  sourceType,
  githubUrl,
  manualContent,
  videoUrls,
  newVideoUrl,
  relatedQuestionIdsText,
  existingSubTopics,
  isFetching,
  onTitleChange,
  onSubTopicChange,
  onMajorChange,
  onSourceTypeChange,
  onGithubUrlChange,
  onManualContentChange,
  onNewVideoUrlChange,
  onRelatedQuestionIdsTextChange,
  onAddVideoUrl,
  onRemoveVideoUrl,
  onBack,
  onVerifyAndPreview,
}: ByteConfigFormProps) {
  return (
    <div className="card p-6 sm:p-8 animate-in fade-in zoom-in-95 duration-300 space-y-6">
      <div className="flex items-center gap-2 text-label-xs font-bold text-on-surface-variant bg-surface-container p-4 rounded-xl border border-outline-variant">
        <span>Destination Folder:</span>
        <span className="text-primary">{selectedCourse}</span>
        <button
          type="button"
          onClick={onBack}
          className="ml-auto btn-ghost text-label-xs py-1 px-2.5 border border-outline-variant"
        >
          Change
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-4">
          <div>
            <label htmlFor="byte-title" className="label-text">
              Specific Title <span className="text-primary">*</span>
            </label>
            <input
              id="byte-title"
              type="text"
              value={title}
              onChange={e => onTitleChange(e.target.value)}
              placeholder="E.g. Introduction to B-Trees"
              className="input-field"
              required
            />
          </div>

          <div>
            <label htmlFor="byte-subtopic" className="label-text">Sub-topic</label>
            <input
              id="byte-subtopic"
              type="text"
              value={subTopic}
              onChange={e => onSubTopicChange(e.target.value)}
              placeholder="E.g. Tree Structures"
              className="input-field"
            />

            {existingSubTopics.length > 0 && (
              <div className="mt-2 space-y-1">
                <span className="text-label-xs text-on-surface-variant block">
                  Existing Sub-topics:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {existingSubTopics.map(st => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => onSubTopicChange(st)}
                      className="text-label-xs px-2.5 py-0.5 rounded-full border border-outline-variant bg-surface-container text-on-surface-variant hover:border-primary hover:text-primary transition-all"
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <MajorSelect value={major} onChange={onMajorChange} />

          {onRelatedQuestionIdsTextChange && (
            <div>
              <label htmlFor="byte-related-ids" className="label-text">Related Question IDs (comma-separated, optional)</label>
              <input
                id="byte-related-ids"
                type="text"
                value={relatedQuestionIdsText || ''}
                onChange={e => onRelatedQuestionIdsTextChange(e.target.value)}
                placeholder="e.g. exit-2017-q1, exit-2017-q4"
                className="input-field text-label-sm font-mono"
              />
            </div>
          )}
        </div>

        <div className="space-y-4 border-t md:border-t-0 md:border-l border-outline-variant pt-6 md:pt-0 md:pl-6">
          <div>
            <label className="label-text">Lesson Content Type</label>
            <div className="grid grid-cols-3 gap-2 bg-surface-container p-1 rounded-xl border border-outline-variant">
              {(['github', 'video', 'manual'] as const).map(type => (
                <button
                  key={type}
                  type="button"
                  onClick={() => onSourceTypeChange(type)}
                  className={`py-2 rounded-lg text-label-xs font-bold transition-all ${
                    sourceType === type
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {type === 'github' ? 'GitHub Raw' : type === 'video' ? 'Video URL' : 'Write MD'}
                </button>
              ))}
            </div>
          </div>

          {sourceType === 'github' && (
            <div className="space-y-2 animate-in fade-in duration-200">
              <div>
                <label htmlFor="byte-github-url" className="label-text">
                  GitHub Raw URL (.md) <span className="text-primary">*</span>
                </label>
                <input
                  id="byte-github-url"
                  type="text"
                  value={githubUrl}
                  onChange={e => onGithubUrlChange(e.target.value)}
                  placeholder="https://raw.githubusercontent.com/.../lesson.md"
                  className="input-field"
                  required
                />
              </div>
              <p className="text-label-xs text-on-surface-variant">
                Supports github.com/blob or raw.githubusercontent.com HTTPS links.
              </p>
            </div>
          )}

          {sourceType === 'video' && (
            <div className="animate-in fade-in duration-200 bg-surface-container p-4 rounded-xl border border-outline-variant">
              <p className="text-label-sm text-on-surface-variant font-medium">
                Video Lesson Mode selected. Add one or more YouTube links below.
              </p>
            </div>
          )}

          {sourceType === 'manual' && (
            <div className="space-y-2 animate-in fade-in duration-200">
              <label htmlFor="byte-manual-body" className="label-text">
                Markdown Body <span className="text-primary">*</span>
              </label>
              <textarea
                id="byte-manual-body"
                value={manualContent}
                onChange={e => onManualContentChange(e.target.value)}
                placeholder="# Write lesson content using Markdown..."
                rows={8}
                className="input-field min-h-[180px] py-3 font-mono text-label-sm leading-relaxed resize-y"
                required
              />
            </div>
          )}

          <VideoUrlManager
            sourceType={sourceType}
            videoUrls={videoUrls}
            newVideoUrl={newVideoUrl}
            onNewVideoUrlChange={onNewVideoUrlChange}
            onAdd={onAddVideoUrl}
            onRemove={onRemoveVideoUrl}
          />
        </div>
      </div>

      <div className="border-t border-outline-variant pt-6 flex justify-end gap-3">
        <button type="button" onClick={onBack} className="btn-secondary">
          Back
        </button>
        <button
          type="button"
          onClick={onVerifyAndPreview}
          disabled={isFetching}
          className="btn-primary"
        >
          {isFetching ? 'Fetching Link...' : 'Verify & Preview'}
        </button>
      </div>
    </div>
  );
}
