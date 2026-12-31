"use client";

import { cn } from "@/lib/utils";

/**
 * Original vector mascot emblem for VolleyScore Arena — "Ace".
 * Stylized geometric volleyball with dynamic kinetic seams and volt-lime spark rays.
 * 100% original artwork.
 */
export function ArenaEmblem({
  className,
  size = 36,
  animate = false,
}: {
  className?: string;
  size?: number;
  animate?: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn(animate && "animate-float-soft", className)}
      aria-label="VolleyScore Arena Ace emblem"
    >
      {/* Kinetic spark rays */}
      <path d="M52 10L56 6" stroke="#C5F82A" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M56 20L61 19" stroke="#C5F82A" strokeWidth="3" strokeLinecap="round" />
      <path d="M44 6L46 2" stroke="#FF6B1A" strokeWidth="3" strokeLinecap="round" />

      {/* Main stylized volleyball body */}
      <circle cx="30" cy="34" r="24" fill="#F5F6F1" stroke="#0B162C" strokeWidth="3.5" />

      {/* Bold panel color blocks (Cobalt + Court Orange) */}
      <path
        d="M11.2 19.6C16.5 13 24.5 9.8 33 10.2C26.5 16.5 23.5 24 23.5 34C17.5 30.5 13.5 25.5 11.2 19.6Z"
        fill="#3B82F6"
      />
      <path
        d="M49.5 20.5C53.2 26.5 54.4 33.8 52.8 40.8C45.8 39 39.2 38 30 38C34.5 29.8 41 23.5 49.5 20.5Z"
        fill="#FF6B1A"
      />
      <path
        d="M14.5 51.2C21.5 57.2 31.5 59.5 41 56.2C38.5 48.2 33 42 23.5 38C18.5 41.2 15.2 46 14.5 51.2Z"
        fill="#C5F82A"
      />

      {/* Crisp geometric seams */}
      <path
        d="M33 10.2C26 17.5 23.2 26 23.5 36.5"
        stroke="#0B162C"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M23.5 36.5C34 36.8 44 38.2 52.8 41"
        stroke="#0B162C"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M23.5 36.5C18.2 40.8 14.8 45.8 13.6 50.8"
        stroke="#0B162C"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Friendly minimal varsity mascot eyes on bright seam */}
      <circle cx="29" cy="28" r="2.2" fill="#0B162C" />
      <circle cx="36.5" cy="26" r="2.2" fill="#0B162C" />
      <path
        d="M30.2 32.2C32 34 34.8 33.4 36.2 31.2"
        stroke="#0B162C"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ArenaWordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <ArenaEmblem size={compact ? 30 : 34} />
      <span className="flex flex-col leading-none">
        <span className="font-display font-extrabold uppercase tracking-tight text-lg text-chalk">
          Volley<span className="text-court">Score</span>{" "}
          <span className="text-volt">Arena</span>
        </span>
        {!compact && (
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">
            Live Club Platform
          </span>
        )}
      </span>
    </span>
  );
}
