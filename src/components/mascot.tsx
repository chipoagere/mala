type Expression = "happy" | "excited" | "thinking" | "sad" | "meh" | "wink" | "crowned";

function eyePath(expression: Expression, cx: number, closed: boolean) {
  if (closed) return `M ${cx - 6} 48 L ${cx + 6} 48`;
  switch (expression) {
    case "sad":
      return `M ${cx - 6} 50 Q ${cx} 54 ${cx + 6} 50`;
    case "meh":
    case "thinking":
      return `M ${cx - 6} 48 L ${cx + 6} 48`;
    default:
      return `M ${cx - 6} 48 Q ${cx} 44 ${cx + 6} 48`;
  }
}

export function MalaMascot({
  expression = "happy",
  size = 72,
  className,
}: {
  expression?: Expression;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 84 84"
      className={className}
      role="img"
      aria-label={`Mala mascot, ${expression}`}
    >
      {expression === "crowned" && (
        <path d="M 24 18 L 30 8 L 36 16 L 42 6 L 48 16 L 54 8 L 60 18 Z" fill="#D4860A" />
      )}
      <ellipse cx="42" cy="46" rx="34" ry="28" fill="#FDFAF4" stroke="#1F1008" strokeWidth="2.5" />
      <path d="M 10 40 Q 42 14 74 40" fill="none" stroke="#1F1008" strokeWidth="2.5" strokeLinecap="round" />
      <path d={eyePath(expression, 34, false)} stroke="#1F1008" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path
        d={eyePath(expression, 58, expression === "wink")}
        stroke="#1F1008"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="28" cy="58" r="4" fill="#C2341E" opacity="0.5" />
      <circle cx="56" cy="58" r="4" fill="#C2341E" opacity="0.5" />
      {expression === "sad" ? (
        <path d="M 36 66 Q 42 61 48 66" stroke="#1F1008" strokeWidth="3" fill="none" strokeLinecap="round" />
      ) : expression === "meh" || expression === "thinking" ? (
        <path d="M 36 66 L 48 66" stroke="#1F1008" strokeWidth="3" fill="none" strokeLinecap="round" />
      ) : (
        <path d="M 34 63 Q 42 71 50 63" stroke="#1F1008" strokeWidth="3" fill="none" strokeLinecap="round" />
      )}
    </svg>
  );
}
