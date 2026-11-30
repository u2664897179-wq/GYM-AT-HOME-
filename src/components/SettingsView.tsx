import { useState } from "react";
import { Volume2, ShieldCheck, Trash2, Check } from "lucide-react";
import { coachAudio } from "../services/coachAudio";
import type { AppSettings, AudioMode, ExperienceLevel } from "../types/fitness";

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onClearHistory: () => void;
  historyCount: number;
}

const EXPERIENCE_LEVELS: Array<{
  id: ExperienceLevel;
  title: string;
  desc: string;
}> = [
  {
    id: "beginner",
    title: "Beginner",
    desc: "Detailed form cues, gentle pacing reminders, and lower-impact scaling options.",
  },
  {
    id: "intermediate",
    title: "Intermediate",
    desc: "Concise alignment reminders, tempo cues, and balanced work-rest encouragement.",
  },
  {
    id: "advanced",
    title: "Advanced",
    desc: "Minimal distraction during sets with direct movement efficiency and pacing notes.",
  },
];

const AUDIO_MODES: Array<{ id: AudioMode; label: string; desc: string }> = [
  {
    id: "voice_and_sfx",
    label: "Coach Voice + Timer Audio",
    desc: "Speaks repetition counts, rest reminders, and technique cues alongside timer chimes.",
  },
  {
    id: "sfx_only",
    label: "Timer Audio Only",
    desc: "Plays crisp chimes for reps, intervals, and rest transitions without voice.",
  },
  {
    id: "muted",
    label: "Muted",
    desc: "Visual-only counters and on-screen coaching messages.",
  },
];

export function SettingsView({
  settings,
  onUpdateSettings,
  onClearHistory,
  historyCount,
}: SettingsViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearedNotice, setClearedNotice] = useState(false);

  const update = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    onUpdateSettings({ ...settings, [key]: value });
  };

  const testAudio = () => {
    coachAudio.playRepChime(settings.audioMode === "muted" ? "sfx_only" : settings.audioMode);
    if (settings.audioMode === "voice_and_sfx") {
      coachAudio.speak(
        "Coach voice is active. Stay steady and keep a comfortable range of motion.",
        "voice_and_sfx",
        "high"
      );
    }
  };

  return (
    <div className="mx-auto max-w-[960px] px-4 py-8 sm:px-6">
      <div className="border-b border-white/10 pb-6">
        <h1 className="font-display text-4xl font-extrabold tracking-tight text-white">
          Settings
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Customize coaching style, camera orientation, skeleton overlays, and audio feedback.
        </p>
      </div>

      <div className="mt-6 space-y-6">
        {/* Experience Level */}
        <section className="rounded-xl border border-white/10 bg-[#12141A] p-5">
          <h2 className="font-display text-2xl font-bold text-white">
            Athlete Experience Level
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Adapts AI coach explanations, live cues, and post-workout summaries.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {EXPERIENCE_LEVELS.map((lvl) => {
              const active = settings.experienceLevel === lvl.id;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => update("experienceLevel", lvl.id)}
                  className={`rounded-lg border p-4 text-left transition-colors cursor-pointer ${
                    active
                      ? "border-orange-500 bg-orange-500/15"
                      : "border-white/10 bg-[#0A0B0E] hover:border-white/25"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-white">{lvl.title}</span>
                    {active && <Check className="h-4 w-4 text-orange-400" />}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{lvl.desc}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Camera & Skeleton Display */}
        <section className="rounded-xl border border-white/10 bg-[#12141A] p-5">
          <h2 className="font-display text-2xl font-bold text-white">
            Camera & Motion Overlay
          </h2>

          <div className="mt-4 space-y-4">
            <div>
              <span className="block text-xs font-semibold text-zinc-300">
                Preferred Camera
              </span>
              <div className="mt-2 inline-flex rounded-lg border border-white/10 bg-[#0A0B0E] p-1">
                <button
                  type="button"
                  onClick={() => update("preferredCamera", "user")}
                  className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    settings.preferredCamera === "user"
                      ? "bg-orange-500 text-white"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Front Camera
                </button>
                <button
                  type="button"
                  onClick={() => update("preferredCamera", "environment")}
                  className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    settings.preferredCamera === "environment"
                      ? "bg-orange-500 text-white"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Rear Camera
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-2">
              <label className="flex items-center justify-between rounded-lg border border-white/10 bg-[#0A0B0E] px-4 py-3 cursor-pointer">
                <span className="text-xs font-medium text-zinc-200">Show Skeleton Overlay</span>
                <input
                  type="checkbox"
                  checked={settings.showSkeleton}
                  onChange={(e) => update("showSkeleton", e.target.checked)}
                  className="h-4 w-4 accent-orange-500"
                />
              </label>

              <label className="flex items-center justify-between rounded-lg border border-white/10 bg-[#0A0B0E] px-4 py-3 cursor-pointer">
                <span className="text-xs font-medium text-zinc-200">Show Joint Angles</span>
                <input
                  type="checkbox"
                  checked={settings.showAngles}
                  onChange={(e) => update("showAngles", e.target.checked)}
                  className="h-4 w-4 accent-orange-500"
                />
              </label>

              <label className="flex items-center justify-between rounded-lg border border-white/10 bg-[#0A0B0E] px-4 py-3 cursor-pointer">
                <span className="text-xs font-medium text-zinc-200">Mirror Front Preview</span>
                <input
                  type="checkbox"
                  checked={settings.mirrorFrontCamera}
                  onChange={(e) => update("mirrorFrontCamera", e.target.checked)}
                  className="h-4 w-4 accent-orange-500"
                />
              </label>
            </div>
          </div>
        </section>

        {/* Audio & Voice */}
        <section className="rounded-xl border border-white/10 bg-[#12141A] p-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                Audio & Coach Voice
              </h2>
              <p className="mt-0.5 text-xs text-zinc-400">
                Choose hands-free voice announcements or subtle timer tones.
              </p>
            </div>
            <button
              type="button"
              onClick={testAudio}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/5 cursor-pointer whitespace-nowrap"
            >
              <Volume2 className="h-3.5 w-3.5 text-orange-400" />
              Test Audio
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {AUDIO_MODES.map((mode) => {
              const active = settings.audioMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => update("audioMode", mode.id)}
                  className={`rounded-lg border p-4 text-left transition-colors cursor-pointer ${
                    active
                      ? "border-orange-500 bg-orange-500/15"
                      : "border-white/10 bg-[#0A0B0E] hover:border-white/25"
                  }`}
                >
                  <div className="text-xs font-semibold text-white">{mode.label}</div>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{mode.desc}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Privacy & Data Management */}
        <section className="rounded-xl border border-white/10 bg-[#12141A] p-5">
          <div className="flex items-start gap-3">
            <ShieldCheck className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-white">
                Local-Only Camera Processing
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                All motion capture and skeleton tracking run directly in your browser using MediaPipe Pose Landmarker. No camera video frames are uploaded, recorded, or permanently stored. Technique feedback provides general form guidance only and does not measure forces, diagnose injuries, or guarantee injury prevention.
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
            <div className="text-xs text-zinc-400">
              Stored sessions on this device:{" "}
              <span className="font-mono text-white tabular-nums">{historyCount}</span>
            </div>

            {!confirmClear ? (
              <button
                type="button"
                disabled={historyCount === 0}
                onClick={() => {
                  setConfirmClear(true);
                  setClearedNotice(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 px-3.5 py-2 text-xs font-medium text-red-400 hover:bg-red-500/10 disabled:opacity-40 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear Workout History
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs text-zinc-300">Erase all local workout data?</span>
                <button
                  type="button"
                  onClick={() => {
                    onClearHistory();
                    setConfirmClear(false);
                    setClearedNotice(true);
                  }}
                  className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
                >
                  Confirm Erase
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded-md border border-white/15 px-3 py-1.5 text-xs text-zinc-300 hover:bg-white/5 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
          {clearedNotice && (
            <p className="mt-2 text-xs text-emerald-400">Workout history cleared.</p>
          )}
        </section>
      </div>
    </div>
  );
}
