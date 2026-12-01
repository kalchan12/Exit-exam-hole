'use client';

import type { ReactNode } from 'react';

interface AdminPageHeaderProps {
  title: string;
  accent?: string;
  subtitle: string;
  badge?: string;
  tabs?: Array<{ id: string; label: string }>;
  activeTab?: string;
  onTabChange?: (tabId: string) => void;
  actions?: ReactNode;
}

export default function AdminPageHeader({
  title,
  accent,
  subtitle,
  badge = 'Admin',
  tabs,
  activeTab,
  onTabChange,
  actions,
}: AdminPageHeaderProps) {
  return (
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-outline-variant">
      <div>
        <div className="flex items-center gap-2.5 mb-1">
          <h1 className="text-headline-2xl font-bold text-on-surface tracking-tight">
            {title} {accent && <span className="text-primary">{accent}</span>}
          </h1>
          <span className="badge bg-primary-container text-on-primary-container text-[10px] font-bold uppercase tracking-wider">
            {badge}
          </span>
        </div>
        <p className="text-label-sm text-on-surface-variant">{subtitle}</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {tabs && tabs.length > 0 && onTabChange && (
          <div className="inline-flex bg-surface-container p-1 rounded-xl border border-outline-variant">
            {tabs.map(t => (
              <button
                key={t.id}
                type="button"
                onClick={() => onTabChange(t.id)}
                className={`px-4 py-1.5 rounded-lg text-label-xs font-bold transition-all ${
                  activeTab === t.id
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
        {actions}
      </div>
    </div>
  );
}
