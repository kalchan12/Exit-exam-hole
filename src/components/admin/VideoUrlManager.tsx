'use client';

interface VideoUrlManagerProps {
  sourceType: string;
  videoUrls: string[];
  newVideoUrl: string;
  onNewVideoUrlChange: (value: string) => void;
  onAdd: () => void;
  onRemove: (index: number) => void;
}

export default function VideoUrlManager({
  sourceType,
  videoUrls,
  newVideoUrl,
  onNewVideoUrlChange,
  onAdd,
  onRemove,
}: VideoUrlManagerProps) {
  return (
    <div className="space-y-3 pt-4 border-t border-outline-variant animate-in fade-in">
      <label className="label-text">
        {sourceType === 'video' ? 'Video Links (At least one required) *' : 'Video Links (Optional)'}
      </label>

      {videoUrls.length > 0 && (
        <div className="space-y-2 bg-surface-container p-3 rounded-xl border border-outline-variant max-h-48 overflow-y-auto">
          {videoUrls.map((url, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-3 text-label-xs bg-surface-container-lowest px-3 py-2 rounded-lg border border-outline-variant"
            >
              <span className="text-on-surface font-mono truncate flex-1">{url}</span>
              <button
                type="button"
                onClick={() => onRemove(idx)}
                className="text-error hover:underline font-bold px-1.5 py-0.5 rounded text-label-xs"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <input
          type="text"
          value={newVideoUrl}
          onChange={e => onNewVideoUrlChange(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault();
              onAdd();
            }
          }}
          placeholder="https://www.youtube.com/watch?v=..."
          className="input-field flex-1 text-label-sm"
        />
        <button
          type="button"
          onClick={onAdd}
          className="btn-secondary text-label-xs shrink-0"
        >
          Add Video
        </button>
      </div>
      <p className="text-label-xs text-on-surface-variant">
        Supports YouTube links. Press &quot;Add Video&quot; or Enter to add.
      </p>
    </div>
  );
}
