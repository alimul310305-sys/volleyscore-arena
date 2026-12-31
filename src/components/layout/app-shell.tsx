"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  History,
  Home,
  Lock,
  Menu,
  Radio,
  Settings,
  ShieldCheck,
  Trophy,
  Unlock,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { ArenaWordmark } from "@/components/brand/arena-mascot";
import { Button, Input } from "@/components/ui/primitives";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useVolleyStore } from "@/lib/data/store";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Arena", icon: Home },
  { href: "/scoring", label: "Scoring", icon: Activity },
  { href: "/live", label: "Live Board", icon: Radio },
  { href: "/history", label: "History", icon: History },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { syncMode, state, settings, isAdminUnlocked, unlockAdmin, lockAdmin } =
    useVolleyStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pinDialogOpen, setPinDialogOpen] = useState(false);
  const [pinInput, setPinInput] = useState("");

  // Public spectator match route renders chromeless full-screen scoreboard!
  const isChromelessSpectator =
    pathname.startsWith("/live/") || pathname.endsWith("/live");

  if (isChromelessSpectator) {
    return <main className="min-h-screen bg-arena-950">{children}</main>;
  }

  const liveCount = state.matches.filter(
    (m) => m.status === "live" || m.status === "between_sets"
  ).length;
  const firstTournament = state.tournaments[0];

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (unlockAdmin(pinInput)) {
      toast.success("Scorer & Admin controls unlocked for this session");
      setPinInput("");
      setPinDialogOpen(false);
    } else {
      toast.error("Incorrect PIN code");
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-arena-900 arena-grid relative">
      {/* Ambient varsity glow accents */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-[420px] overflow-hidden -z-10">
        <div className="absolute -top-32 left-1/4 h-72 w-72 rounded-full bg-teamA/15 blur-[110px]" />
        <div className="absolute -top-24 right-1/4 h-72 w-72 rounded-full bg-court/15 blur-[110px]" />
      </div>

      {/* Floating Frosted Pill Header (varsity-inspired original layout) */}
      <header className="sticky top-0 z-40 px-3 pt-3 sm:px-6 sm:pt-4">
        <div className="mx-auto max-w-7xl rounded-full border border-arena-700/90 bg-arena-950/85 backdrop-blur-xl px-4 py-2.5 flex items-center justify-between gap-3 shadow-lg">
          <Link href="/" className="shrink-0" onClick={() => setMobileOpen(false)}>
            <ArenaWordmark compact />
          </Link>

          {/* Center Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="Main Navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold uppercase tracking-wider transition-all",
                    active
                      ? "bg-arena-800 text-volt border border-arena-700"
                      : "text-slate-300 hover:text-chalk hover:bg-arena-800/50"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                  {item.href === "/live" && liveCount > 0 && (
                    <span className="ml-0.5 inline-flex items-center gap-1 rounded-full bg-red-500/20 px-1.5 py-0.5 text-[10px] font-bold text-red-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-red-400 animate-pulse-subtle" />
                      {liveCount}
                    </span>
                  )}
                </Link>
              );
            })}
            {firstTournament && (
              <Link
                href={`/tournaments/${firstTournament.id}`}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold uppercase tracking-wider transition-all",
                  pathname.startsWith("/tournaments/")
                    ? "bg-arena-800 text-volt border border-arena-700"
                    : "text-slate-300 hover:text-chalk hover:bg-arena-800/50"
                )}
              >
                <Trophy className="h-3.5 w-3.5" />
                <span>Tournament</span>
              </Link>
            )}
          </nav>

          {/* Right Status & Primary Pill CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <span
              className={cn(
                "hidden sm:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider border",
                syncMode === "supabase"
                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
                  : "bg-amber-500/15 text-amber-300 border-amber-500/35"
              )}
              title={
                syncMode === "supabase"
                  ? "Connected to Supabase Realtime"
                  : "Local browser persistence + multi-tab live sync"
              }
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  syncMode === "supabase" ? "bg-emerald-400" : "bg-amber-400"
                )}
              />
              {syncMode === "supabase" ? "Supabase" : "Local Mode"}
            </span>

            {settings.scorerPin && (
              <button
                type="button"
                onClick={() => {
                  if (isAdminUnlocked) {
                    lockAdmin();
                    toast.info("Scorer controls locked (read-only mode)");
                  } else {
                    setPinDialogOpen(true);
                  }
                }}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider border transition-colors",
                  isAdminUnlocked
                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25"
                    : "bg-red-500/15 text-red-300 border-red-500/35 hover:bg-red-500/25"
                )}
                title={isAdminUnlocked ? "Lock Admin Controls" : "Unlock Admin Controls"}
              >
                {isAdminUnlocked ? (
                  <Unlock className="h-3.5 w-3.5" />
                ) : (
                  <Lock className="h-3.5 w-3.5" />
                )}
                <span className="hidden md:inline">
                  {isAdminUnlocked ? "Unlocked" : "Locked"}
                </span>
              </button>
            )}

            <Link
              href="/tournaments/new"
              className="hidden sm:inline-flex items-center gap-2 rounded-full bg-chalk pl-4 pr-1.5 py-1.5 text-xs font-extrabold uppercase tracking-wider text-arena-950 hover:bg-volt transition-colors"
            >
              <span>New Event</span>
              <span className="h-6 w-6 rounded-full bg-arena-950 text-chalk flex items-center justify-center">
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-full border border-arena-700 bg-arena-850 text-chalk"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden mx-auto mt-2 max-w-7xl rounded-3xl border border-arena-700 bg-arena-950/95 backdrop-blur-xl p-3 shadow-2xl space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-bold uppercase tracking-wider",
                    active ? "bg-volt text-arena-950" : "text-slate-200 hover:bg-arena-800"
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  {item.href === "/live" && liveCount > 0 && (
                    <span className="rounded-full bg-red-500 px-2 py-0.5 text-[10px] text-white">
                      {liveCount} Live
                    </span>
                  )}
                </Link>
              );
            })}
            {firstTournament && (
              <Link
                href={`/tournaments/${firstTournament.id}`}
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-bold uppercase tracking-wider text-slate-200 hover:bg-arena-800"
              >
                <Trophy className="h-4 w-4 text-court" />
                {firstTournament.name}
              </Link>
            )}
            <Link
              href="/tournaments/new"
              onClick={() => setMobileOpen(false)}
              className="mt-2 flex items-center justify-center gap-2 rounded-2xl bg-chalk px-4 py-3 text-sm font-extrabold uppercase tracking-wider text-arena-950"
            >
              Create Tournament
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 py-6 sm:py-8">
        {children}
      </main>

      {/* Subtle Varsity Watermark Footer */}
      <footer className="mt-10 border-t border-arena-800/90 bg-arena-950/60 overflow-hidden">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <ArenaWordmark />
            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold uppercase tracking-wider text-slate-400">
              <Link href="/live" className="hover:text-volt transition-colors">
                Public Scoreboard
              </Link>
              <Link href="/scoring" className="hover:text-volt transition-colors">
                Live Console
              </Link>
              <Link href="/history" className="hover:text-volt transition-colors">
                Match History
              </Link>
              <Link href="/settings" className="hover:text-volt transition-colors">
                Admin Settings
              </Link>
            </div>
          </div>
          <div className="mt-6 flex items-end justify-between gap-4">
            <p className="text-xs text-slate-500">
              Built for fast courtside scoring · Local-first with Supabase Realtime ready.
            </p>
            <div className="hidden md:block font-display text-5xl font-extrabold uppercase tracking-tighter text-arena-800/60 select-none leading-none">
              VOLLEYSCORE ARENA
            </div>
          </div>
        </div>
      </footer>

      {/* PIN Unlock Modal */}
      <Dialog open={pinDialogOpen} onOpenChange={setPinDialogOpen}>
        <DialogContent
          title="Unlock Scorer Controls"
          description="Enter your arena PIN to enable tournament editing and live scoring actions."
        >
          <form onSubmit={handlePinSubmit} className="space-y-4">
            <div className="flex items-center gap-3 rounded-2xl bg-arena-900/70 border border-arena-700 p-3 text-xs text-slate-300">
              <ShieldCheck className="h-5 w-5 text-volt shrink-0" />
              <span>
                Spectator scoreboards remain open and read-only without any PIN.
              </span>
            </div>
            <Input
              type="password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Enter PIN code"
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setPinDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Unlock Arena</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
