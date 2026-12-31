"use client";

import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { type Match } from "@/types/volleyball";
import { applyQuickMatchResult } from "@/lib/engines/scoring";
import { Button, Input } from "@/components/ui/primitives";
import { Dialog, DialogContent } from "@/components/ui/dialog";

export function QuickResultModal({
  match,
  open,
  onOpenChange,
  onSave,
}: {
  match: Match | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (updated: Match) => void;
}) {
  const [rows, setRows] = useState<{ scoreA: string; scoreB: string }[]>([]);

  useEffect(() => {
    if (!match) return;
    const count = match.config.bestOf;
    const initial = Array.from({ length: count }, (_, idx) => {
      const existing = match.sets.find((s) => s.setNumber === idx + 1);
      return {
        scoreA: existing ? String(existing.scoreA) : "",
        scoreB: existing ? String(existing.scoreB) : "",
      };
    });
    setRows(initial);
  }, [match, open]);

  if (!match) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = rows
      .filter((r) => r.scoreA !== "" || r.scoreB !== "")
      .map((r) => ({
        scoreA: Math.max(0, Math.min(60, Number(r.scoreA) || 0)),
        scoreB: Math.max(0, Math.min(60, Number(r.scoreB) || 0)),
      }));

    if (parsed.length === 0) {
      toast.error("Please enter at least one set score.");
      return;
    }

    for (let i = 0; i < parsed.length; i++) {
      if (parsed[i].scoreA === parsed[i].scoreB) {
        toast.error(`Set ${i + 1} cannot end in a tie.`);
        return;
      }
    }

    const updated = applyQuickMatchResult(match, parsed);
    onSave(updated);
    toast.success("Match result saved — standings & bracket updated");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Enter Match Result"
        description={`${match.roundLabel} · Best of ${match.config.bestOf} (scores 0–60)`}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-[72px_1fr_1fr] gap-3 text-xs font-bold uppercase tracking-wider text-slate-400 px-1">
            <span>Set</span>
            <span className="text-center truncate" style={{ color: match.teamAColor }}>
              {match.teamAName}
            </span>
            <span className="text-center truncate" style={{ color: match.teamBColor }}>
              {match.teamBName}
            </span>
          </div>

          <div className="space-y-2.5">
            {rows.map((row, idx) => (
              <div
                key={idx}
                className="grid grid-cols-[72px_1fr_1fr] gap-3 items-center"
              >
                <span className="text-xs font-mono font-bold text-slate-300">
                  Set {idx + 1}
                  {idx === match.config.bestOf - 1 && (
                    <span className="block text-[9px] text-court uppercase">
                      Decider
                    </span>
                  )}
                </span>
                <Input
                  type="number"
                  min={0}
                  max={60}
                  placeholder="0"
                  value={row.scoreA}
                  onChange={(e) =>
                    setRows((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, scoreA: e.target.value } : r))
                    )
                  }
                  className="text-center font-display text-xl font-bold tabular-nums"
                />
                <Input
                  type="number"
                  min={0}
                  max={60}
                  placeholder="0"
                  value={row.scoreB}
                  onChange={(e) =>
                    setRows((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, scoreB: e.target.value } : r))
                    )
                  }
                  className="text-center font-display text-xl font-bold tabular-nums"
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-arena-700/80">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Result</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
