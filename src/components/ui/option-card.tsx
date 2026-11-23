"use client";

export function OptionCard({
  label,
  sublabel,
  emoji,
  selected,
  onClick,
}: {
  label: string;
  sublabel?: string;
  emoji?: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-2xl border-2 px-4 py-3 text-left transition w-full ${
        selected ? "border-spice bg-spice/10" : "border-dark/10 bg-white hover:border-dark/25"
      }`}
    >
      <div className="flex items-center gap-2">
        {emoji && <span className="text-xl">{emoji}</span>}
        <span className="font-semibold text-sm">{label}</span>
      </div>
      {sublabel && <p className="text-xs text-muted mt-0.5">{sublabel}</p>}
    </button>
  );
}
