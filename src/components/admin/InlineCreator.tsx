'use client';

interface InlineCreatorProps {
  isAdding: boolean;
  value: string;
  onValueChange: (value: string) => void;
  onAdd: () => void;
  onCancel: () => void;
  onStart: () => void;
  placeholder?: string;
  buttonLabel?: string;
  noun?: string;
}

export default function InlineCreator({
  isAdding,
  value,
  onValueChange,
  onAdd,
  onCancel,
  onStart,
  placeholder = 'New name...',
  buttonLabel = 'Add',
  noun = 'New',
}: InlineCreatorProps) {
  return (
    <div className="p-5 rounded-xl border border-dashed border-outline-variant bg-surface-container-low flex flex-col justify-center min-h-[82px]">
      {isAdding ? (
        <form
          onSubmit={e => {
            e.preventDefault();
            onAdd();
          }}
          className="space-y-2 w-full"
        >
          <input
            type="text"
            value={value}
            onChange={e => onValueChange(e.target.value)}
            placeholder={placeholder}
            className="input-field h-9 text-label-sm"
            required
            autoFocus
          />
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={onCancel}
              className="btn-ghost text-label-xs px-2.5 py-1"
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary text-label-xs px-3 py-1">
              {buttonLabel}
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={onStart}
          className="w-full h-full flex items-center justify-center gap-2 text-on-surface-variant hover:text-primary transition-colors"
        >
          <span className="text-xl">+</span>
          <span className="text-label-xs font-bold uppercase tracking-wider">{noun}</span>
        </button>
      )}
    </div>
  );
}
