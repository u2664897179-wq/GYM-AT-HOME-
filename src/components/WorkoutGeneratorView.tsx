import { useState } from "react";
import { Shuffle, Plus, Trash2, Play, ArrowUp, ArrowDown } from "lucide-react";
import { EXERCISES, EXERCISE_MAP } from "../data/exercises";
import { WORKOUT_TEMPLATES } from "../data/templates";
import { generateWorkoutPlan } from "../services/workoutGenerator";
import type {
  ExerciseDifficulty,
  ExerciseId,
  WorkoutFormat,
  WorkoutPlan,
} from "../types/fitness";

interface WorkoutGeneratorViewProps {
  currentWorkout: WorkoutPlan;
  onStartWorkout: (plan: WorkoutPlan) => void;
}

const FORMATS: Array<{ id: WorkoutFormat; label: string; summary: string }> = [
  { id: "AMRAP", label: "AMRAP", summary: "As many rounds as possible in set time" },
  { id: "EMOM", label: "EMOM", summary: "Start assigned reps every minute on the minute" },
  { id: "FOR TIME", label: "For Time", summary: "Complete set rounds while tracking elapsed time" },
  { id: "INTERVAL", label: "Interval Training", summary: "Alternate fixed work and rest periods" },
];

const DIFFICULTIES: ExerciseDifficulty[] = ["Beginner", "Intermediate", "Advanced"];

export function WorkoutGeneratorView({
  currentWorkout,
  onStartWorkout,
}: WorkoutGeneratorViewProps) {
  const [plan, setPlan] = useState<WorkoutPlan>(currentWorkout);
  const [durationMin, setDurationMin] = useState(
    Math.max(3, Math.round(currentWorkout.durationSec / 60))
  );
  const [rounds, setRounds] = useState(Math.max(1, currentWorkout.rounds || 3));
  const [workSec, setWorkSec] = useState(currentWorkout.workSec || 40);
  const [restSec, setRestSec] = useState(currentWorkout.restSec || 20);
  const [exerciseCount, setExerciseCount] = useState(3);
  const [addExerciseId, setAddExerciseId] = useState<ExerciseId>("air-squats");

  const handleGenerate = () => {
    const generated = generateWorkoutPlan({
      format: plan.format,
      difficulty: plan.difficulty,
      durationMinutes: durationMin,
      rounds,
      workSec,
      restSec,
      exerciseCount,
    });
    setPlan(generated);
  };

  const handleFormatChange = (format: WorkoutFormat) => {
    setPlan((prev) => ({
      ...prev,
      format,
      rounds: format === "AMRAP" ? 0 : Math.max(1, rounds),
      workSec: format === "INTERVAL" ? workSec : prev.workSec,
      restSec: format === "INTERVAL" ? restSec : format === "EMOM" ? 0 : prev.restSec,
      durationSec:
        format === "INTERVAL"
          ? prev.exercises.length * Math.max(1, rounds) * (workSec + restSec)
          : durationMin * 60,
    }));
  };

  const handleDifficultyChange = (difficulty: ExerciseDifficulty) => {
    setPlan((prev) => ({ ...prev, difficulty }));
  };

  const updateDurationMinutes = (mins: number) => {
    const clamped = Math.min(45, Math.max(2, mins));
    setDurationMin(clamped);
    setPlan((prev) => ({ ...prev, durationSec: clamped * 60 }));
  };

  const updateRounds = (nextRounds: number) => {
    const clamped = Math.min(15, Math.max(1, nextRounds));
    setRounds(clamped);
    setPlan((prev) => ({
      ...prev,
      rounds: clamped,
      durationSec:
        prev.format === "INTERVAL"
          ? prev.exercises.length * clamped * (workSec + restSec)
          : prev.durationSec,
    }));
  };

  const updateIntervalTiming = (nextWork: number, nextRest: number) => {
    const w = Math.min(120, Math.max(10, nextWork));
    const r = Math.min(120, Math.max(5, nextRest));
    setWorkSec(w);
    setRestSec(r);
    setPlan((prev) => ({
      ...prev,
      workSec: w,
      restSec: r,
      durationSec:
        prev.format === "INTERVAL"
          ? prev.exercises.length * Math.max(1, prev.rounds || rounds) * (w + r)
          : prev.durationSec,
    }));
  };

  const updateTargetValue = (itemId: string, val: number) => {
    const clamped = Math.min(120, Math.max(3, val));
    setPlan((prev) => ({
      ...prev,
      exercises: prev.exercises.map((item) =>
        item.id === itemId ? { ...item, targetValue: clamped } : item
      ),
    }));
  };

  const removeExercise = (itemId: string) => {
    setPlan((prev) => {
      if (prev.exercises.length <= 1) return prev;
      return {
        ...prev,
        exercises: prev.exercises.filter((e) => e.id !== itemId),
      };
    });
  };

  const moveExercise = (index: number, direction: -1 | 1) => {
    setPlan((prev) => {
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= prev.exercises.length) return prev;
      const copy = [...prev.exercises];
      const [moved] = copy.splice(index, 1);
      copy.splice(nextIndex, 0, moved);
      return { ...prev, exercises: copy };
    });
  };

  const addExercise = () => {
    const def = EXERCISE_MAP[addExerciseId];
    const targetValue = def.trackingMode === "hold" ? def.defaultDurationSec : def.defaultReps;
    setPlan((prev) => ({
      ...prev,
      exercises: [
        ...prev.exercises,
        { id: `item-${Date.now()}`, exerciseId: addExerciseId, targetValue },
      ],
    }));
  };

  const applyTemplate = (tpl: WorkoutPlan) => {
    setPlan({ ...tpl, exercises: tpl.exercises.map((e) => ({ ...e })) });
    setDurationMin(Math.max(2, Math.round(tpl.durationSec / 60)));
    setRounds(Math.max(1, tpl.rounds || 3));
    if (tpl.workSec) setWorkSec(tpl.workSec);
    if (tpl.restSec) setRestSec(tpl.restSec);
  };

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-white/10 pb-6">
        <div>
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-white">
            Workout Generator
          </h1>
          <p className="mt-1 text-sm text-zinc-400 max-w-2xl">
            Build custom AMRAP, EMOM, For Time, and Interval sessions or start from a curated difficulty template.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGenerate}
          className="inline-flex items-center gap-2 rounded-lg border border-orange-500/40 bg-orange-500/10 px-4 py-2.5 text-xs font-semibold text-orange-300 hover:bg-orange-500/20 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Shuffle className="h-4 w-4" />
          Auto-Generate WOD
        </button>
      </div>

      {/* Templates Row */}
      <section className="mt-6">
        <h2 className="text-sm font-semibold text-zinc-200">Quick Templates</h2>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {WORKOUT_TEMPLATES.map((tpl) => {
            const isSelected = plan.id === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => applyTemplate(tpl)}
                className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                  isSelected
                    ? "border-orange-500 bg-orange-500/10"
                    : "border-white/10 bg-[#12141A] hover:border-white/25"
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-display text-xl font-bold text-white">{tpl.title}</span>
                  <span className="font-mono text-xs text-orange-400 tabular-nums shrink-0">
                    {tpl.format}
                  </span>
                </div>
                <div className="mt-1 text-xs text-zinc-400">
                  {tpl.difficulty} · {Math.round(tpl.durationSec / 60)} min · {tpl.exercises.length} movements
                </div>
                <p className="mt-2 text-xs text-zinc-400 line-clamp-2">{tpl.description}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Builder Split */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Configuration Controls */}
        <div className="lg:col-span-5 space-y-5 rounded-xl border border-white/10 bg-[#12141A] p-5">
          <div>
            <label className="block text-xs font-semibold text-zinc-300">Workout Title</label>
            <input
              type="text"
              value={plan.title}
              onChange={(e) => setPlan((p) => ({ ...p, title: e.target.value }))}
              className="mt-2 w-full rounded-lg border border-white/10 bg-[#0A0B0E] px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-zinc-300">Format</span>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {FORMATS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => handleFormatChange(f.id)}
                  className={`rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                    plan.format === f.id
                      ? "border-orange-500 bg-orange-500/15 text-white"
                      : "border-white/10 bg-[#0A0B0E] text-zinc-400 hover:text-white"
                  }`}
                >
                  <div className="text-xs font-semibold">{f.label}</div>
                  <div className="mt-0.5 text-[11px] text-zinc-400 leading-snug">{f.summary}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-zinc-300">Difficulty Tier</span>
            <div className="mt-2 flex gap-1 rounded-lg bg-[#0A0B0E] p-1 border border-white/10">
              {DIFFICULTIES.map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => handleDifficultyChange(diff)}
                  className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    plan.difficulty === diff
                      ? "bg-orange-500 text-white"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {diff}
                </button>
              ))}
            </div>
          </div>

          {/* Timing Parameters */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            {plan.format !== "INTERVAL" && (
              <div>
                <label className="block text-xs font-medium text-zinc-300">
                  {plan.format === "FOR TIME" ? "Time Cap (min)" : "Duration (min)"}
                </label>
                <input
                  type="number"
                  min={2}
                  max={45}
                  value={durationMin}
                  onChange={(e) => updateDurationMinutes(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0A0B0E] px-3 py-2 font-mono text-sm text-white tabular-nums focus:border-orange-500 focus:outline-none"
                />
              </div>
            )}

            {(plan.format === "FOR TIME" || plan.format === "INTERVAL") && (
              <div>
                <label className="block text-xs font-medium text-zinc-300">Rounds</label>
                <input
                  type="number"
                  min={1}
                  max={15}
                  value={rounds}
                  onChange={(e) => updateRounds(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0A0B0E] px-3 py-2 font-mono text-sm text-white tabular-nums focus:border-orange-500 focus:outline-none"
                />
              </div>
            )}

            {plan.format === "INTERVAL" && (
              <>
                <div>
                  <label className="block text-xs font-medium text-zinc-300">Work (sec)</label>
                  <input
                    type="number"
                    min={10}
                    max={120}
                    step={5}
                    value={workSec}
                    onChange={(e) => updateIntervalTiming(Number(e.target.value), restSec)}
                    className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0A0B0E] px-3 py-2 font-mono text-sm text-white tabular-nums focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300">Rest (sec)</label>
                  <input
                    type="number"
                    min={5}
                    max={120}
                    step={5}
                    value={restSec}
                    onChange={(e) => updateIntervalTiming(workSec, Number(e.target.value))}
                    className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0A0B0E] px-3 py-2 font-mono text-sm text-white tabular-nums focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </>
            )}

            {(plan.format === "AMRAP" || plan.format === "FOR TIME") && (
              <div>
                <label className="block text-xs font-medium text-zinc-300">
                  Transition Rest (sec)
                </label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  step={5}
                  value={plan.restSec}
                  onChange={(e) =>
                    setPlan((p) => ({ ...p, restSec: Math.max(0, Math.min(60, Number(e.target.value))) }))
                  }
                  className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0A0B0E] px-3 py-2 font-mono text-sm text-white tabular-nums focus:border-orange-500 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-zinc-300">
                Auto-Gen Exercises
              </label>
              <input
                type="number"
                min={2}
                max={6}
                value={exerciseCount}
                onChange={(e) => setExerciseCount(Math.min(6, Math.max(2, Number(e.target.value))))}
                className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0A0B0E] px-3 py-2 font-mono text-sm text-white tabular-nums focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Right: Exercise Sequence & Launch */}
        <div className="lg:col-span-7 rounded-xl border border-white/10 bg-[#12141A] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">{plan.title}</h2>
              <div className="mt-0.5 text-xs text-zinc-400">
                {plan.format} · {plan.difficulty} ·{" "}
                <span className="font-mono tabular-nums">
                  {Math.round(plan.durationSec / 60)} min
                </span>
                {plan.rounds > 0 && ` · ${plan.rounds} rounds`}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onStartWorkout(plan)}
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-orange-500 to-red-600 px-5 py-2.5 text-xs font-semibold text-white hover:from-orange-400 hover:to-red-500 transition-all cursor-pointer whitespace-nowrap"
            >
              <Play className="h-4 w-4" />
              Start This Workout
            </button>
          </div>

          {/* Exercise List */}
          <div className="mt-4 divide-y divide-white/10">
            {plan.exercises.map((item, idx) => {
              const def = EXERCISE_MAP[item.exerciseId];
              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs text-orange-400 tabular-nums w-6">
                      0{idx + 1}
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-white">{def.name}</div>
                      <div className="text-xs text-zinc-400">
                        {def.category} · {def.difficulty}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="text-xs text-zinc-400">
                      {def.trackingMode === "hold" ? "Seconds" : "Reps"}
                    </label>
                    <input
                      type="number"
                      min={3}
                      max={120}
                      value={item.targetValue}
                      onChange={(e) => updateTargetValue(item.id, Number(e.target.value))}
                      className="w-20 rounded-md border border-white/10 bg-[#0A0B0E] px-2.5 py-1.5 font-mono text-sm text-white text-right tabular-nums focus:border-orange-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => moveExercise(idx, -1)}
                      disabled={idx === 0}
                      aria-label="Move exercise up"
                      className="rounded-md border border-white/10 p-1.5 text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveExercise(idx, 1)}
                      disabled={idx === plan.exercises.length - 1}
                      aria-label="Move exercise down"
                      className="rounded-md border border-white/10 p-1.5 text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeExercise(item.id)}
                      disabled={plan.exercises.length <= 1}
                      aria-label="Remove exercise"
                      className="rounded-md border border-white/10 p-1.5 text-zinc-400 hover:text-red-400 disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Add Exercise Bar */}
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
            <select
              value={addExerciseId}
              onChange={(e) => setAddExerciseId(e.target.value as ExerciseId)}
              aria-label="Select exercise to add"
              className="flex-1 min-w-[200px] rounded-lg border border-white/10 bg-[#0A0B0E] px-3 py-2 text-xs text-white focus:border-orange-500 focus:outline-none"
            >
              {EXERCISES.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name} ({ex.difficulty})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={addExercise}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Movement
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
