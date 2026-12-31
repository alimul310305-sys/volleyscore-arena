"use client";

import React from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import { useVolleyStore } from "@/lib/data/store";

/**
 * Displays a crisp read-only notice when Arena Scorer PIN lock is enabled and locked.
 */
export function AdminLockBanner() {
  const { isAdminUnlocked, settings } = useVolleyStore();
  if (isAdminUnlocked || !settings.scorerPin) return null;

  return (
    <div className="mb-5 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-amber-200">
      <span className="flex items-center gap-2 font-semibold">
        <Lock className="h-4 w-4 text-amber-400" />
        Read-Only Spectator Mode — Unlock with your Arena PIN in the top navbar to edit or score.
      </span>
      <Link
        href="/settings"
        className="text-xs font-bold uppercase tracking-wider text-volt hover:underline"
      >
        Manage PIN
      </Link>
    </div>
  );
}
