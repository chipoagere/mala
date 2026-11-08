"use client";

import { useEffect, useRef, useState } from "react";

export type Expression =
  | "happy"
  | "excited"
  | "hungry"
  | "wink"
  | "thinking"
  | "sad"
  | "meh"
  | "tasty"
  | "mindblown"
  | "crowned";

const OUTLINE = "#7A4A20";
const COLORS = {
  cream: "#F6EDD8",
  spice: "#C2341E",
  gold: "#D4860A",
  dark: "#1F1008",
  muted: "#8C6A4A",
  white: "#FDFAF4",
};

const BLINKABLE: Expression[] = ["happy", "excited", "crowned"];

function Cheeks({ big = false }: { big?: boolean }) {
  const rx = big ? 9 : 7;
  const ry = big ? 6 : 5;
  return (
    <>
      <ellipse cx={34} cy={90} rx={rx} ry={ry} fill={COLORS.spice} opacity={0.35} />
      <ellipse cx={86} cy={90} rx={rx} ry={ry} fill={COLORS.spice} opacity={0.35} />
    </>
  );
}

const EYE_L = { cx: 44, cy: 79 };
const EYE_R = { cx: 76, cy: 79 };

function RoundEyes({ blinkRy }: { blinkRy: number }) {
  return (
    <>
      <ellipse cx={EYE_L.cx} cy={EYE_L.cy} rx={6} ry={blinkRy} fill={COLORS.dark} />
      <ellipse cx={EYE_R.cx} cy={EYE_R.cy} rx={6} ry={blinkRy} fill={COLORS.dark} />
      <circle cx={EYE_L.cx - 2} cy={EYE_L.cy - 2} r={1.6} fill={COLORS.white} />
      <circle cx={EYE_R.cx - 2} cy={EYE_R.cy - 2} r={1.6} fill={COLORS.white} />
    </>
  );
}

function Face({ expression, blinkRy }: { expression: Expression; blinkRy: number }) {
  switch (expression) {
    case "excited":
      return (
        <>
          <RoundEyes blinkRy={blinkRy} />
          <ellipse cx={60} cy={97} rx={11} ry={8} fill={COLORS.dark} />
          <ellipse cx={60} cy={100} rx={6} ry={3} fill={COLORS.spice} opacity={0.8} />
          <path
            d="M20,32 l4,-7 M100,32 l-4,-7 M60,24 l0,-9"
            stroke={COLORS.gold}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
          <Cheeks big />
        </>
      );
    case "hungry":
      return (
        <>
          <path d="M38,79 q6,-7 12,0" stroke={COLORS.dark} strokeWidth={3.4} strokeLinecap="round" fill="none" />
          <path d="M70,79 q6,-7 12,0" stroke={COLORS.dark} strokeWidth={3.4} strokeLinecap="round" fill="none" />
          <ellipse cx={60} cy={98} rx={9} ry={10} fill={COLORS.dark} />
          <ellipse cx={86} cy={86} rx={3} ry={5} fill="#8FC7E8" opacity={0.85} />
          <Cheeks />
        </>
      );
    case "wink":
      return (
        <>
          <RoundEyes blinkRy={blinkRy} />
          <path d="M70,79 q6,4 12,0" stroke={COLORS.dark} strokeWidth={3.4} strokeLinecap="round" fill="none" />
          <path d="M46,92 Q62,101 78,90" stroke={COLORS.dark} strokeWidth={3.4} strokeLinecap="round" fill="none" />
          <Cheeks />
        </>
      );
    case "thinking":
      return (
        <>
          <circle cx={EYE_L.cx} cy={EYE_L.cy - 2} r={5} fill={COLORS.dark} />
          <circle cx={EYE_R.cx} cy={EYE_R.cy - 2} r={5} fill={COLORS.dark} />
          <path d="M68,66 q8,-4 14,-1" stroke={COLORS.dark} strokeWidth={2.6} strokeLinecap="round" fill="none" />
          <path d="M50,95 L70,95" stroke={COLORS.dark} strokeWidth={3.4} strokeLinecap="round" fill="none" />
          <circle cx={98} cy={34} r={2.2} fill={COLORS.muted} opacity={0.7} />
          <circle cx={104} cy={25} r={3} fill={COLORS.muted} opacity={0.7} />
          <circle cx={111} cy={14} r={4} fill={COLORS.muted} opacity={0.7} />
          <Cheeks />
        </>
      );
    case "sad":
      return (
        <>
          <path d="M36,74 Q44,66 52,75" stroke={COLORS.dark} strokeWidth={3.2} strokeLinecap="round" fill="none" />
          <path d="M68,75 Q76,66 84,74" stroke={COLORS.dark} strokeWidth={3.2} strokeLinecap="round" fill="none" />
          <circle cx={EYE_L.cx} cy={EYE_L.cy + 2} r={4.5} fill={COLORS.dark} />
          <circle cx={EYE_R.cx} cy={EYE_R.cy + 2} r={4.5} fill={COLORS.dark} />
          <path d="M46,100 Q60,90 74,100" stroke={COLORS.dark} strokeWidth={3.4} strokeLinecap="round" fill="none" />
          <path d="M30,84 q-2,6 0,10 q3,2 4,-2 q1,-5 -4,-8 Z" fill="#8FC7E8" opacity={0.85} />
        </>
      );
    case "meh":
      return (
        <>
          <path d="M38,79 L50,79" stroke={COLORS.dark} strokeWidth={3.4} strokeLinecap="round" />
          <path d="M70,79 L82,79" stroke={COLORS.dark} strokeWidth={3.4} strokeLinecap="round" />
          <path d="M48,95 L72,95" stroke={COLORS.dark} strokeWidth={3.4} strokeLinecap="round" />
        </>
      );
    case "tasty":
      return (
        <>
          <path d="M36,78 Q44,68 52,78" stroke={COLORS.dark} strokeWidth={3.4} strokeLinecap="round" fill="none" />
          <path d="M68,78 Q76,68 84,78" stroke={COLORS.dark} strokeWidth={3.4} strokeLinecap="round" fill="none" />
          <ellipse cx={60} cy={97} rx={13} ry={10} fill={COLORS.dark} />
          <ellipse cx={60} cy={103} rx={6} ry={4} fill="#D14B4B" />
          <path d="M18,50 q4,-6 8,-1 q-4,4 -8,1 Z" fill={COLORS.spice} opacity={0.7} />
          <Cheeks big />
        </>
      );
    case "mindblown":
      return (
        <>
          <circle cx={EYE_L.cx} cy={EYE_L.cy} r={9} fill={COLORS.white} stroke={COLORS.dark} strokeWidth={2} />
          <circle cx={EYE_R.cx} cy={EYE_R.cy} r={9} fill={COLORS.white} stroke={COLORS.dark} strokeWidth={2} />
          <circle cx={EYE_L.cx} cy={EYE_L.cy} r={3.5} fill={COLORS.dark} />
          <circle cx={EYE_R.cx} cy={EYE_R.cy} r={3.5} fill={COLORS.dark} />
          <circle cx={60} cy={99} r={9} fill={COLORS.dark} />
          <path
            d="M14,60 l-8,-3 M18,46 l-7,-5 M102,46 l7,-5 M106,60 l8,-3 M60,20 l0,-9"
            stroke={COLORS.gold}
            strokeWidth={2.6}
            strokeLinecap="round"
          />
          <Cheeks big />
        </>
      );
    case "crowned":
      return (
        <>
          <RoundEyes blinkRy={blinkRy} />
          <path d="M46,92 Q60,100 74,92" stroke={COLORS.dark} strokeWidth={3.4} strokeLinecap="round" fill="none" />
          <path
            d="M32,40 L40,24 L52,36 L60,20 L68,36 L80,24 L88,40 Z"
            fill={COLORS.gold}
            stroke={OUTLINE}
            strokeWidth={2.5}
          />
          <circle cx={40} cy={24} r={3} fill={COLORS.spice} />
          <circle cx={60} cy={20} r={3.4} fill={COLORS.spice} />
          <circle cx={80} cy={24} r={3} fill={COLORS.spice} />
          <Cheeks />
        </>
      );
    case "happy":
    default:
      return (
        <>
          <RoundEyes blinkRy={blinkRy} />
          <path d="M46,92 Q60,100 74,92" stroke={COLORS.dark} strokeWidth={3.4} strokeLinecap="round" fill="none" />
          <Cheeks />
        </>
      );
  }
}

export function MalaMascot({
  expression = "happy",
  size = 140,
  floating = false,
  onClick,
  className,
}: {
  expression?: Expression;
  size?: number;
  floating?: boolean;
  onClick?: () => void;
  className?: string;
}) {
  const [blinkRy, setBlinkRy] = useState(6);
  const [wiggle, setWiggle] = useState(0);
  const wiggleTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!BLINKABLE.includes(expression)) return;
    let cancelled = false;
    let openTimer: ReturnType<typeof setTimeout>;
    const blink = () => {
      if (cancelled) return;
      setBlinkRy(0.6);
      openTimer = setTimeout(() => !cancelled && setBlinkRy(6), 90);
    };
    const interval = setInterval(blink, 3200 + Math.random() * 1500);
    return () => {
      cancelled = true;
      clearInterval(interval);
      clearTimeout(openTimer);
    };
  }, [expression]);

  function handleClick() {
    if (wiggleTimeout.current) clearTimeout(wiggleTimeout.current);
    setWiggle(1);
    wiggleTimeout.current = setTimeout(() => setWiggle(0), 420);
    onClick?.();
  }

  return (
    <div
      onClick={onClick ? handleClick : undefined}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      className={`${floating ? "mala-float" : ""} ${wiggle ? "mala-wiggle" : ""} ${
        onClick ? "cursor-pointer" : ""
      } ${className ?? ""}`}
      style={{ width: size, height: size, display: "inline-block" }}
    >
      <svg width={size} height={size} viewBox="0 0 120 120" fill="none" role="img" aria-label={`Mala, ${expression}`}>
        <path
          d="M14,86 C14,60 30,42 60,42 C90,42 106,60 106,86 C106,98 94,104 60,104 C26,104 14,98 14,86 Z"
          fill={COLORS.cream}
          stroke={OUTLINE}
          strokeWidth={3}
        />
        <path
          d="M18,56 q8,-11 16,0 q8,-11 16,0 q8,-11 16,0 q8,-11 16,0 q8,-11 16,0"
          stroke={OUTLINE}
          strokeWidth={2.5}
          strokeLinecap="round"
          fill="none"
          opacity={0.75}
        />
        <Face expression={expression} blinkRy={blinkRy} />
      </svg>
    </div>
  );
}
