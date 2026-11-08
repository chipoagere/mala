export function Card({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`rounded-3xl bg-white shadow-sm border border-dark/5 p-5 ${className}`}>
      {children}
    </div>
  );
}
