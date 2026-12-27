"use client";
import { AppearanceOptions } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/ui/Workspace";

import { CelebrationSetting } from "@/components/Achievement";
import HistoryCenter from "@/components/HistoryCenter"
import PrivacyCenter from "@/components/PrivacyCenter"
import { ReminderSettings } from "@/components/Reminders";
import React, { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  Sliders,
  Download,
  Database,
  Trash2,
  Check,
  Save,
  FileSpreadsheet,
  FileCode,
} from "lucide-react";

export default function SettingsPage() {
  const { user } = useAuth();

  // Scoring weights
  const [studyWeight, setStudyWeight] = useState(35);
  const [sleepWeight, setSleepWeight] = useState(30);
  const [exerciseWeight, setExerciseWeight] = useState(20);
  const [hobbyWeight, setHobbyWeight] = useState(10);
  const [consistencyWeight, setConsistencyWeight] = useState(5);

  // AI settings
  const [aiConfigured, setAiConfigured] = useState(false);

  // Status & Feedback
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState<string | null>(null);
  const [isClearing, setIsClearing] = useState(false);
  const [clearMessage, setClearMessage] = useState<string | null>(null);

  useEffect(() => {
    async function loadSettings() {
      try {
        setLoading(true);
        const res = await fetch("/api/settings");
        if (res.ok) {
          const data = await res.json();
          if (data.settings?.scoringWeights) {
            try {
              const parsed = JSON.parse(data.settings.scoringWeights);
              setStudyWeight(parsed.study ?? 35);
              setSleepWeight(parsed.sleep ?? 30);
              setExerciseWeight(parsed.exercise ?? 20);
              setHobbyWeight(parsed.hobby ?? 10);
              setConsistencyWeight(parsed.consistency ?? 5);
            } catch {}
          }
          setAiConfigured(Boolean(data.aiConfigured));
        }
      } catch (err) {
        console.error("Failed to load settings:", err);
      } finally {
        setLoading(false);
      }
    }
    loadSettings();
  }, []);

  const totalWeight =
    studyWeight +
    sleepWeight +
    exerciseWeight +
    hobbyWeight +
    consistencyWeight;

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError("");
    setIsSaving(true);
    setSaveSuccess(false);

    try {
      const scoringWeights = {
        study: studyWeight,
        sleep: sleepWeight,
        exercise: exerciseWeight,
        hobby: hobbyWeight,
        consistency: consistencyWeight,
      };

      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scoringWeights,
        }),
      });

      if (!res.ok)
        throw Error((await res.json()).error || "Unable to save preferences.");
      if (res.ok) {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
      }
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Unable to save preferences.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSeedData = async () => {
    if (
      !confirm(
        "Add synthetic plans, routines and targets? This replaces overlapping dates and targets in this demo workspace.",
      )
    )
      return;
    setIsSeeding(true);
    setSeedMessage(null);
    try {
      const res = await fetch("/api/backup/seed", { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        setSeedMessage(
          "Successfully generated 30 days of realistic routine data and 5 planned days!",
        );
        window.dispatchEvent(new CustomEvent("routine_updated"));
      } else {
        setSeedMessage(data.error || "Failed to seed demo data.");
      }
    } catch {
      setSeedMessage("Network error during seed.");
    } finally {
      setIsSeeding(false);
    }
  };

  const handleClearData = async () => {
    if (
      !confirm(
        "Are you sure you want to delete ALL your routine and plan records? This cannot be undone.",
      )
    ) {
      return;
    }
    setIsClearing(true);
    setClearMessage(null);
    try {
      const res = await fetch("/api/backup/clear", { method: "POST",body:JSON.stringify({confirm:true}) });
      const data = await res.json();
      if (res.ok) {
        setClearMessage("Demo routines and plans removed. Other data remains.");
        window.dispatchEvent(new CustomEvent("routine_updated"));
      } else {
        setClearMessage(data.error || "Failed to clear data.");
      }
    } catch {
      setClearMessage("Network error during clear.");
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <div className="work settings">
      {/* Header */}
      <div>
        <PageHeader
          title="Settings and Privacy"
          context={<span className="os-kicker">Workspace preferences</span>}
        />
      </div>

      <div className="settings-top">
        <AppearanceOptions />
        <section className="panel stack">
          <h2>Profile and privacy</h2>
          {loading && <small role="status">Loading preferences…</small>}
          <p>
            {user?.name} · {user?.email}
          </p>
          <p>
            Your account owns your routines and conversations. Use the profile
            menu to sign out.
          </p>
          {user && <CelebrationSetting userId={user.id} />}
        </section>
      </div>
      {saveError && <p role="alert">{saveError}</p>}
      <form onSubmit={handleSaveSettings} className="space-y-6">
        {/* Transparent Routine Score Weights */}
        <div className="os-surface-card p-6 space-y-5 shadow-2xl">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
            <div className="flex items-center space-x-2.5">
              <div className="p-2 bg-indigo-500/10 text-indigo-400 rounded-xl border border-indigo-500/20">
                <Sliders className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  Daily score weights
                </h3>
                <p className="text-xs text-zinc-400">
                  Configure how many points each routine category contributes to
                  your 100-point score
                </p>
              </div>
            </div>

            <div className="text-right">
              <span className="text-xs text-zinc-400">Total Points: </span>
              <span
                className={`text-sm font-bold font-mono ${
                  totalWeight === 100 ? "text-emerald-400" : "text-amber-400"
                }`}
              >
                {totalWeight}/100
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="settings-field-1"
                className="block text-xs font-medium text-zinc-400 mb-1"
              >
                Study Points (max 100)
              </label>
              <input
                id="settings-field-1"
                type="number"
                min="0"
                max="100"
                value={studyWeight}
                onChange={(e) => setStudyWeight(parseInt(e.target.value) || 0)}
                className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-xl text-white text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="settings-field-2"
                className="block text-xs font-medium text-zinc-400 mb-1"
              >
                Sleep Points (max 100)
              </label>
              <input
                id="settings-field-2"
                type="number"
                min="0"
                max="100"
                value={sleepWeight}
                onChange={(e) => setSleepWeight(parseInt(e.target.value) || 0)}
                className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-xl text-white text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="settings-field-3"
                className="block text-xs font-medium text-zinc-400 mb-1"
              >
                Exercise Points (Running & Workout)
              </label>
              <input
                id="settings-field-3"
                type="number"
                min="0"
                max="100"
                value={exerciseWeight}
                onChange={(e) =>
                  setExerciseWeight(parseInt(e.target.value) || 0)
                }
                className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-xl text-white text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="settings-field-4"
                className="block text-xs font-medium text-zinc-400 mb-1"
              >
                Hobby / Creative Time Points
              </label>
              <input
                id="settings-field-4"
                type="number"
                min="0"
                max="100"
                value={hobbyWeight}
                onChange={(e) => setHobbyWeight(parseInt(e.target.value) || 0)}
                className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-xl text-white text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="settings-field-5"
                className="block text-xs font-medium text-zinc-400 mb-1"
              >
                Consistency Points (Logged Routine)
              </label>
              <input
                id="settings-field-5"
                type="number"
                min="0"
                max="100"
                value={consistencyWeight}
                onChange={(e) =>
                  setConsistencyWeight(parseInt(e.target.value) || 0)
                }
                className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-xl text-white text-sm"
              />
            </div>
          </div>
        </div>

        {/* Coach configuration */}
        <section className="panel">
          <h2>AI coach</h2>
          <p>
            {aiConfigured
              ? "Live coaching is configured on the server."
              : "Live coaching requires a server provider key. Weekly summaries remain available."}
          </p>
        </section>

        <div className="flex items-center space-x-4">
          <button
            type="submit"
            disabled={isSaving}
            className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-indigo-600/20 transition flex items-center space-x-2 disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? "Saving Settings..." : "Save Preferences"}</span>
          </button>

          {saveSuccess && (
            <span className="flex items-center space-x-1.5 text-xs text-emerald-400 font-medium animate-in fade-in">
              <Check className="w-4 h-4" />
              <span role="status">Preferences saved successfully!</span>
            </span>
          )}
        </div>
      </form>

      {user && <HistoryCenter key={"history"+user.id} owner={user.id}/>}
      {user && <PrivacyCenter key={user.id} owner={user.id} demo={process.env.NODE_ENV==="development"&&user.email.endsWith("@demo.routine.invalid")}/>}
      {user && <ReminderSettings userId={user.id} />}
      {/* Data Export & Backup Section */}
      <div className="os-surface-card p-6 space-y-4 shadow-2xl">
        <div className="flex items-center space-x-2.5 border-b border-zinc-800 pb-4">
          <div className="p-2 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20">
            <Download className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">
              Export personal data
            </h3>
            <p className="text-xs text-zinc-400">
              CSV includes routines. JSON includes settings, plans, calendar, goals, habits, focus, intelligence, experiments, memory, learning, journal, decisions and chats. Protect downloaded copies.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href="/api/backup/export?format=csv"
            download
            className="px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-semibold rounded-xl border border-zinc-700 flex items-center space-x-2 transition"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
            <span>Export as CSV (.csv)</span>
          </a>
          <a
            href="/api/backup/export?format=json"
            download
            className="px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-semibold rounded-xl border border-zinc-700 flex items-center space-x-2 transition"
          >
            <FileCode className="w-4 h-4 text-indigo-400" />
            <span>Export as JSON (.json)</span>
          </a>
        </div>
      </div>

      {process.env.NODE_ENV==="development"&&user?.email.endsWith("@demo.routine.invalid") && (
        <div className="os-surface-card p-6 space-y-4 shadow-2xl">
          <div className="flex items-center space-x-2.5 border-b border-zinc-800 pb-4">
            <div className="p-2 bg-amber-500/10 text-amber-400 rounded-xl border border-amber-500/20">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                Demo routines and plans
              </h3>
              <p className="text-xs text-zinc-400">
                Generate synthetic examples or remove only routines and plans.
                Goals, habits, sessions and conversations remain.
              </p>
            </div>
          </div>

          {seedMessage && (
            <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400 text-xs">
              {seedMessage}
            </div>
          )}

          {clearMessage && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-400 text-xs">
              {clearMessage}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleSeedData}
              disabled={isSeeding}
              className="px-4 py-2.5 bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 text-xs font-semibold rounded-xl border border-amber-500/30 flex items-center space-x-2 transition disabled:opacity-50 cursor-pointer"
            >
              <Database className="w-4 h-4" />
              <span>
                {isSeeding
                  ? "Generating 30-Day Dataset..."
                  : "Generate 30-Day Realistic Sample Data"}
              </span>
            </button>

            <button
              type="button"
              onClick={handleClearData}
              disabled={isClearing}
              className="px-4 py-2.5 bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 text-xs font-semibold rounded-xl border border-rose-500/30 flex items-center space-x-2 transition disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>
                {isClearing ? "Clearing Data..." : "Remove routines and plans"}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
