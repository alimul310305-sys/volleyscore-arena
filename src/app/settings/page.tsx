"use client";

import React, { useRef, useState } from "react";
import {
  Database,
  Download,
  Lock,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  SectionHeader,
} from "@/components/ui/primitives";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useVolleyStore } from "@/lib/data/store";
import { downloadFile } from "@/lib/utils";

export default function AdminSettingsPage() {
  const {
    settings,
    updateSettings,
    syncMode,
    supabaseError,
    exportStateJson,
    importStateJson,
    loadDemoTournament,
    resetAllData,
    isAdminUnlocked,
    state,
  } = useVolleyStore();

  const [clubName, setClubName] = useState(settings.clubName);
  const [timeoutSec, setTimeoutSec] = useState(settings.timeoutDurationSec);
  const [pinDraft, setPinDraft] = useState(settings.scorerPin);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      clubName: clubName.trim() || "VolleyScore Arena",
      timeoutDurationSec: Math.max(10, Math.min(120, Number(timeoutSec) || 30)),
      scorerPin: pinDraft.trim(),
    });
    toast.success("Arena settings saved");
  };

  const handleExportAll = () => {
    downloadFile("volleyscore-arena-backup.json", exportStateJson());
    toast.success("Full workspace backup exported");
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importStateJson(text);
    if (res.ok) toast.success("Backup restored successfully");
    else toast.error(res.error || "Invalid backup file");
    e.target.value = "";
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <SectionHeader
        eyebrow="Arena Administration"
        title="Admin"
        highlight="Settings"
        description="Configure scorer PIN lock, timeout duration, Supabase Realtime sync, and local backup/restore."
      />

      {/* General & Security Settings */}
      <Card className="p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-volt" />
          <h2 className="font-display text-2xl font-extrabold uppercase">
            01. Club &amp; Access Controls
          </h2>
        </div>

        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Club / Arena Name</Label>
              <Input
                value={clubName}
                disabled={!isAdminUnlocked}
                onChange={(e) => setClubName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Timeout Timer Duration (seconds)</Label>
              <Input
                type="number"
                min={10}
                max={120}
                disabled={!isAdminUnlocked}
                value={timeoutSec}
                onChange={(e) => setTimeoutSec(Number(e.target.value) || 30)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-court" />
              Optional Scorer / Admin PIN Lock
            </Label>
            <Input
              type="password"
              value={pinDraft}
              disabled={!isAdminUnlocked}
              onChange={(e) => setPinDraft(e.target.value)}
              placeholder="Leave blank to keep open for local testing"
            />
            <p className="text-xs text-slate-400">
              When set, scoring &amp; admin controls require unlocking in the top navbar.
              Note: For strict multi-user server security in production, enable Supabase Auth
              with the provided `user_roles` RLS policies.
            </p>
          </div>

          <Button type="submit" disabled={!isAdminUnlocked}>
            Save Settings
          </Button>
        </form>
      </Card>

      {/* Supabase Sync Status */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Database className="h-5 w-5 text-teamA" />
            <h2 className="font-display text-2xl font-extrabold uppercase">
              02. Database &amp; Live Sync
            </h2>
          </div>
          <Badge variant={syncMode === "supabase" ? "emerald" : "orange"}>
            {syncMode === "supabase" ? "Supabase Connected" : "Local Fallback Active"}
          </Badge>
        </div>

        {syncMode === "supabase" ? (
          <p className="text-sm text-emerald-300">
            Connected to Supabase Realtime. All tournament edits and match points sync across
            mobile spectator devices automatically.
          </p>
        ) : (
          <div className="space-y-2 text-sm text-slate-300">
            <p>
              Currently running in zero-config <strong>Local Persistence Mode</strong>{" "}
              (browser <code className="text-volt">localStorage</code> +{" "}
              <code className="text-volt">BroadcastChannel</code> multi-tab live sync).
            </p>
            <p className="text-xs text-slate-400">
              To enable cross-device cloud sync on Vercel, add{" "}
              <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
              <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to your environment variables and run{" "}
              <code>supabase/migrations/001_initial_schema.sql</code> in the Supabase SQL
              Editor.
            </p>
          </div>
        )}

        {supabaseError && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-300">
            Supabase sync notice: {supabaseError}
          </div>
        )}
      </Card>

      {/* Backup, Demo & Reset */}
      <Card className="p-6 space-y-4">
        <h2 className="font-display text-2xl font-extrabold uppercase">
          03. Data &amp; Backups
        </h2>
        <p className="text-xs text-slate-400">
          Currently storing {state.tournaments.length} tournament(s) and {state.matches.length}{" "}
          match(es).
        </p>

        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={handleExportAll}>
            <Download className="h-4 w-4" />
            Export Full Backup (JSON)
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={handleImport}
          />
          <Button
            variant="outline"
            disabled={!isAdminUnlocked}
            onClick={() => fileRef.current?.click()}
          >
            <Upload className="h-4 w-4" />
            Import Backup
          </Button>
          <Button
            variant="secondary"
            disabled={!isAdminUnlocked}
            onClick={() => {
              loadDemoTournament();
              toast.success("Loaded 16-team Championship Cup 2026 demo!");
            }}
          >
            <RefreshCw className="h-4 w-4" />
            Reload Demo Cup
          </Button>
          <Button
            variant="destructive"
            disabled={!isAdminUnlocked}
            onClick={() => setConfirmReset(true)}
          >
            <Trash2 className="h-4 w-4" />
            Clear All Data
          </Button>
        </div>
      </Card>

      <Dialog open={confirmReset} onOpenChange={setConfirmReset}>
        <DialogContent
          title="Clear All Arena Data?"
          description="This wipes all tournaments, pools, teams, and matches from local storage."
        >
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setConfirmReset(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                resetAllData();
                setConfirmReset(false);
                toast.info("All local data cleared");
              }}
            >
              Yes, Clear Everything
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
