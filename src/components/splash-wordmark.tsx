"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";

export function SplashWordmark() {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const start = () => {
    timer.current = setTimeout(() => router.push("/staff-login"), 1200);
  };
  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
  };

  return (
    <h1
      onMouseDown={start}
      onMouseUp={cancel}
      onMouseLeave={cancel}
      onTouchStart={start}
      onTouchEnd={cancel}
      className="text-5xl font-extrabold text-spice tracking-tight select-none cursor-default"
    >
      mala
    </h1>
  );
}
