import { useMemo, useState } from "react";
import { Play, ChevronDown, ChevronUp, Award, Activity } from "lucide-react";
import {
  computePersonalRecords,
  computeTechniqueHistory,
  computeWeeklyActivity,
} from "../services/storage";
import type { WorkoutSessionRecord } from "../types/fitness";

interface ProgressViewProps {
  history: WorkoutSessionRecord[];
  onStartFirstWorkout: () => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function ProgressView({ history, onStartFirstWorkout }: ProgressViewProps) {
  const [expandedId, setExpandedId] = useState<string | null>(
    history[0]?.id ?? null
  );
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);

  const personalRecords = useMemo(() => computePersonalRecords(history), [history]);
  const weeklyActivity = useMemo(() => computeWeeklyActivity(history), [history]);
  const techniqueHistory = useMemo(() => computeTechniqueHistory(history), [history]);

  const totals = useMemo(() => {
    const workouts = history.length;
    const completedCount = history.filter((h) => h.completed).length;
    const totalReps = history.reduce((acc, h) => acc + h.totalCompletedReps, 0);
    const totalMinutes = Math.round(
      history.reduce((acc, h) => acc + h.durationSec, 0) / 60
    );
    const completionRate = workouts > 0 ? Math.round((completedCount / workouts) * 100) : 0;
    return { workouts, totalReps, totalMinutes, completionRate };
  }, [history]);

  const maxWeeklyReps = Math.max(
    10,
    ...weeklyActivity.map((d) => d.reps)
  );

  if (history.length === 0) {
    return (
      <div className="mx-auto max-w-[1400px] px-4 py-10 sm:px-6">
        <div className="border-b border-white/10 pb-6">
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-white">
            Performance Progress
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Track completed repetitions, personal records, weekly volume, and technique cues.
          </p>
        </div>

        <div className="mt-10 rounded-xl border border-white/10 bg-[#12141A] p-12 text-center">
          <Activity className="mx-auto h-10 w-10 text-orange-500" />
          <h2 className="mt-4 font-display text-2xl font-bold text-white">
            No Completed Workouts Yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-zinc-400">
            Complete a camera-tracked workout to record your real repetitions, durations, personal records, and AI coach debriefs locally in your browser.
          </p>
          <button
            type="button"
            onClick={onStartFirstWorkout}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-orange-500 to-red-600 px-5 py-2.5 text-xs font-semibold text-white hover:from-orange-400 hover:to-red-500 cursor-pointer"
          >
            <Play className="h-4 w-4" />
            Start Your First Workout
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6">
      <div className="border-b border-white/10 pb-6">
        <h1 className="font-display text-4xl font-extrabold tracking-tight text-white">
          Performance Progress
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Real session metrics, personal records, and technique history stored locally on this device.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-white/10 bg-[#12141A] p-5">
          <div className="text-xs text-zinc-400">Workouts Logged</div>
          <div className="mt-2 font-mono text-3xl font-bold text-white tabular-nums">
            {totals.workouts}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#12141A] p-5">
          <div className="text-xs text-zinc-400">Total Reps & Hold Sec</div>
          <div className="mt-2 font-mono text-3xl font-bold text-orange-400 tabular-nums">
            {totals.totalReps}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#12141A] p-5">
          <div className="text-xs text-zinc-400">Active Minutes</div>
          <div className="mt-2 font-mono text-3xl font-bold text-white tabular-nums">
            {totals.totalMinutes}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#12141A] p-5">
          <div className="text-xs text-zinc-400">Completion Rate</div>
          <div className="mt-2 font-mono text-3xl font-bold text-white tabular-nums">
            {totals.completionRate}%
          </div>
        </div>
      </div>

      {/* Weekly Activity Chart + Personal Records */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-xl border border-white/10 bg-[#12141A] p-5">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                7-Day Activity
              </h2>
              <p className="text-xs text-zinc-400">
                Daily repetitions and hold seconds completed
              </p>
            </div>
            {hoveredDay !== null && weeklyActivity[hoveredDay] && (
              <div className="font-mono text-xs text-orange-400 tabular-nums">
                {weeklyActivity[hoveredDay].dayLabel}: {weeklyActivity[hoveredDay].reps} reps ·{" "}
                {weeklyActivity[hoveredDay].minutes} min
              </div>
            )}
          </div>

          <div className="mt-5">
            <svg
              viewBox="0 0 560 210"
              className="w-full h-52"
              role="img"
              aria-label="Weekly repetitions bar chart"
            >
              {/* Horizontal reference lines */}
              {[0, 0.5, 1].map((frac, i) => {
                const y = 170 - frac * 135;
                const val = Math.round(maxWeeklyReps * frac);
                return (
                  <g key={i}>
                    <line
                      x1="36"
                      y1={y}
                      x2="544"
                      y2={y}
                      stroke="rgba(255,255,255,0.08)"
                      strokeDasharray="3 4"
                    />
                    <text
                      x="28"
                      y={y + 4}
                      textAnchor="end"
                      fill="#71717A"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {weeklyActivity.map((day, idx) => {
                const colWidth = 72;
                const barWidth = 34;
                const x = 44 + idx * colWidth + (colWidth - barWidth) / 2;
                const barH = Math.max(4, (day.reps / maxWeeklyReps) * 135);
                const y = 170 - barH;
                const active = hoveredDay === idx;

                return (
                  <g
                    key={day.dateKey}
                    onMouseEnter={() => setHoveredDay(idx)}
                    onMouseLeave={() => setHoveredDay(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={x}
                      y={y}
                      width={barWidth}
                      height={barH}
                      rx="4"
                      fill={
                        day.reps === 0
                          ? "rgba(255,255,255,0.07)"
                          : active
                            ? "#FB923C"
                            : "#F97316"
                      }
                    />
                    {day.reps > 0 && (
                      <text
                        x={x + barWidth / 2}
                        y={y - 6}
                        textAnchor="middle"
                        fill="#F4F4F6"
                        fontSize="10"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {day.reps}
                      </text>
                    )}
                    <text
                      x={x + barWidth / 2}
                      y="192"
                      textAnchor="middle"
                      fill={active ? "#FFFFFF" : "#A1A1AA"}
                      fontSize="11"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {day.dayLabel}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Personal Records */}
        <div className="lg:col-span-5 rounded-xl border border-white/10 bg-[#12141A] p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-white">
              Personal Records
            </h2>
            <Award className="h-5 w-5 text-orange-400" />
          </div>
          <p className="text-xs text-zinc-400">
            Best single-session count per movement
          </p>

          <div className="mt-4 divide-y divide-white/10">
            {personalRecords.slice(0, 6).map((pr) => (
              <div
                key={pr.exerciseId}
                className="flex items-center justify-between py-2.5 text-sm"
              >
                <div>
                  <div className="font-medium text-white">{pr.exerciseName}</div>
                  <div className="text-xs text-zinc-500">
                    {new Date(pr.achievedAt).toLocaleDateString()}
                  </div>
                </div>
                <div className="font-mono text-sm font-semibold text-orange-400 tabular-nums">
                  {pr.bestSingleSession}{" "}
                  <span className="text-xs text-zinc-400 font-normal">
                    {pr.trackingMode === "hold" ? "sec" : "reps"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Technique Feedback History & Workout Log */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Technique History */}
        <div className="lg:col-span-4 rounded-xl border border-white/10 bg-[#12141A] p-5">
          <h2 className="font-display text-2xl font-bold text-white">
            Technique Cue History
          </h2>
          <p className="text-xs text-zinc-400">
            Most common form reminders observed by pose tracking
          </p>

          {techniqueHistory.length === 0 ? (
            <p className="mt-5 text-xs text-zinc-400">
              No form cautions triggered yet. Keep moving with controlled form.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-white/10">
              {techniqueHistory.slice(0, 6).map((item) => (
                <div key={item.message} className="py-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-medium text-zinc-200 leading-snug">
                      {item.message}
                    </span>
                    <span className="font-mono text-xs text-orange-400 tabular-nums shrink-0">
                      {item.count}x
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-zinc-500">
                    Last noted during {item.lastExercise} ·{" "}
                    {new Date(item.lastSeen).toLocaleDateString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Workout History List */}
        <div className="lg:col-span-8 rounded-xl border border-white/10 bg-[#12141A] p-5">
          <h2 className="font-display text-2xl font-bold text-white">
            Workout History
          </h2>
          <p className="text-xs text-zinc-400">
            Click any session to inspect exercise breakdowns and AI coach notes
          </p>

          <div className="mt-4 divide-y divide-white/10">
            {history.map((session) => {
              const isOpen = expandedId === session.id;
              return (
                <div key={session.id} className="py-3">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : session.id)}
                    className="flex w-full items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-semibold text-white">
                        {session.workoutTitle}
                      </div>
                      <div className="mt-0.5 text-xs text-zinc-400">
                        {session.format} · {new Date(session.endedAt).toLocaleString([], {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}{" "}
                        · {session.completed ? "Completed" : "Ended Early"}
                      </div>
                    </div>

                    <div className="flex items-center gap-5 shrink-0">
                      <div className="text-right">
                        <div className="font-mono text-sm font-semibold text-white tabular-nums">
                          {session.totalCompletedReps} reps
                        </div>
                        <div className="font-mono text-xs text-zinc-400 tabular-nums">
                          {formatDuration(session.durationSec)}
                        </div>
                      </div>
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 text-zinc-400" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-zinc-400" />
                      )}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="mt-3 rounded-lg border border-white/10 bg-[#0A0B0E] p-4 space-y-3">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {session.exercises.map((ex, idx) => (
                          <div
                            key={`${ex.exerciseId}-${idx}`}
                            className="flex items-center justify-between text-xs border-b border-white/5 pb-1.5"
                          >
                            <span className="text-zinc-300">{ex.name}</span>
                            <span className="font-mono text-orange-400 tabular-nums">
                              {ex.completedValue}/{ex.targetValue}{" "}
                              {ex.trackingMode === "hold" ? "sec" : "reps"}
                            </span>
                          </div>
                        ))}
                      </div>

                      {session.aiSummary && (
                        <div className="border-t border-white/10 pt-3">
                          <div className="text-xs font-semibold text-orange-400">
                            AI Coach Summary
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-zinc-300 whitespace-pre-line">
                            {session.aiSummary}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
