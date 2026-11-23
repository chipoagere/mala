export function Card({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`rounded-xl bg-white border border-dark/10 p-6 ${className}`}>
      {children}
    </div>
  );
}
