export function AppHeader({ title }: { title?: string }) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-dark/10 px-4 py-3 flex items-center justify-between">
      <span className="text-xl font-semibold tracking-tight">mala</span>
      {title && <span className="text-sm font-semibold text-muted">{title}</span>}
    </header>
  );
}
