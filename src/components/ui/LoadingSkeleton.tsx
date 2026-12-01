export function PageSkeleton() {
  return (
    <div className="animate-pulse space-y-6 py-4">
      <div className="h-10 bg-surface-container-highest rounded-xl w-48" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-24 bg-surface-container-highest rounded-xl" />
        ))}
      </div>
      <div className="h-48 bg-surface-container-highest rounded-xl" />
    </div>
  );
}
