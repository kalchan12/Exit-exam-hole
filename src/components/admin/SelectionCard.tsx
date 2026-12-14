'use client';

interface SelectionCardProps {
  title: string;
  desc: string;
  icon: string;
  onClick: () => void;
  variant?: 'purple' | 'indigo';
}

export default function SelectionCard({
  title,
  desc,
  icon,
  onClick,
  variant = 'purple',
}: SelectionCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`card-hover group p-6 text-left border transition-all duration-300 relative overflow-hidden min-h-[140px] flex flex-col justify-center ${
        variant === 'purple'
          ? 'border-outline-variant hover:border-primary/50'
          : 'border-outline-variant hover:border-secondary/50'
      }`}
    >
      <span className="block text-3xl mb-3 group-hover:scale-110 group-hover:-translate-y-1 transition-all origin-left">
        {icon}
      </span>
      <span className="block text-headline-xl-mobile font-bold text-on-surface mb-1 leading-tight">
        {title}
      </span>
      <span className="block text-label-xs text-on-surface-variant leading-relaxed pr-4">{desc}</span>
    </button>
  );
}
