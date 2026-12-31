"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  BarChart3,
  Calendar,
  GitBranch,
  Layers,
  LayoutDashboard,
  Radio,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

export function TournamentNav({ tournamentId }: { tournamentId: string }) {
  const pathname = usePathname();
  const base = `/tournaments/${tournamentId}`;

  const tabs = [
    { href: base, label: "Overview", icon: LayoutDashboard, exact: true },
    { href: `${base}/pools`, label: "Pools", icon: Layers },
    { href: `${base}/teams`, label: "Teams", icon: Users },
    { href: `${base}/fixtures`, label: "Fixtures", icon: Calendar },
    { href: `${base}/standings`, label: "Standings", icon: BarChart3 },
    { href: `${base}/bracket`, label: "Bracket", icon: GitBranch },
    { href: `${base}/results`, label: "Results", icon: Award },
    { href: `${base}/live`, label: "Public Live", icon: Radio },
  ];

  return (
    <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-6 border-b border-arena-700/80">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = tab.exact
          ? pathname === tab.href
          : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-bold uppercase tracking-wider transition-all shrink-0",
              active
                ? "bg-volt text-arena-950"
                : "bg-arena-850/70 border border-arena-700/80 text-slate-300 hover:bg-arena-800 hover:text-chalk"
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
