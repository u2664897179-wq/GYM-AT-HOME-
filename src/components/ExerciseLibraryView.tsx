import { useState, useMemo } from "react";
import { Search, Play, MessageSquare, X, Camera, ShieldCheck, Loader2 } from "lucide-react";
import { BODY_PART_OPTIONS, EXERCISES } from "../data/exercises";
import type {
  BodyPartFocus,
  ExerciseDefinition,
  ExerciseDifficulty,
  ExperienceLevel,
} from "../types/fitness";
import { ExerciseDemoSvg } from "./ExerciseDemoSvg";

interface ExerciseLibraryViewProps {
  experienceLevel: ExperienceLevel;
  onPracticeExercise: (exercise: ExerciseDefinition, bodyPartFocus?: BodyPartFocus) => void;
}

const BODY_PART_FILTERS: Array<"All" | BodyPartFocus> = ["All", ...BODY_PART_OPTIONS];

const DIFFICULTIES: Array<"All" | ExerciseDifficulty> = [
  "All",
  "Beginner",
  "Intermediate",
  "Advanced",
];

export function ExerciseLibraryView({
  experienceLevel,
  onPracticeExercise,
}: ExerciseLibraryViewProps) {
  const [search, setSearch] = useState("");
  const [bodyPartFilter, setBodyPartFilter] = useState<"All" | BodyPartFocus>("All");
  const [difficultyFilter, setDifficultyFilter] = useState<"All" | ExerciseDifficulty>("All");
  const [selected, setSelected] = useState<ExerciseDefinition | null>(null);
  const [modalBodyPart, setModalBodyPart] = useState<BodyPartFocus>("Glutes");

  const [coachQuestion, setCoachQuestion] = useState("");
  const [coachReply, setCoachReply] = useState<string | null>(null);
  const [coachError, setCoachError] = useState<string | null>(null);
  const [coachLoading, setCoachLoading] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return EXERCISES.filter((ex) => {
      if (bodyPartFilter !== "All" && !ex.bodyParts.includes(bodyPartFilter)) return false;
      if (difficultyFilter !== "All" && ex.difficulty !== difficultyFilter) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.category.toLowerCase().includes(q) ||
        ex.bodyParts.some((bp) => bp.toLowerCase().includes(q)) ||
        ex.targetMuscles.some((m) => m.toLowerCase().includes(q))
      );
    });
  }, [search, bodyPartFilter, difficultyFilter]);

  const openDetail = (ex: ExerciseDefinition) => {
    setSelected(ex);
    const initialFocus =
      bodyPartFilter !== "All" && ex.bodyParts.includes(bodyPartFilter)
        ? bodyPartFilter
        : ex.primaryFocus;
    setModalBodyPart(initialFocus);
    setCoachReply(null);
    setCoachError(null);
    setCoachQuestion("");
  };

  const askAiCoach = async (customQuestion?: string) => {
    if (!selected) return;
    setCoachLoading(true);
    setCoachError(null);
    try {
      const focusCue = selected.bodyPartCues[modalBodyPart];
      const res = await fetch("/api/coach/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exerciseName: `${selected.name} (${modalBodyPart} focus)`,
          difficulty: selected.difficulty,
          instructions: selected.instructions,
          techniqueGuidance: focusCue
            ? [focusCue, ...selected.techniqueGuidance]
            : selected.techniqueGuidance,
          experienceLevel,
          question: customQuestion || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to reach AI Coach.");
      }
      setCoachReply(data.reply);
    } catch (err) {
      setCoachError(err instanceof Error ? err.message : "Failed to load AI coaching.");
    } finally {
      setCoachLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-white/10 pb-6">
        <div>
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-white">
            Exercise Library
          </h1>
          <p className="mt-1 text-sm text-zinc-400 max-w-2xl">
            Filter by specific body-part focus — Right Leg, Left Leg, Hips, Glutes, Shoulders, Core, Chest, or Arms — to inspect targeted joint mechanics and practice with live skeleton highlighting.
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search body part or movement..."
            aria-label="Search exercises by body part or name"
            className="w-full rounded-lg border border-white/10 bg-[#12141A] py-2 pl-9 pr-3 text-sm text-white placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Body Part Focus & Difficulty Filters */}
      <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#12141A] p-1 border border-white/10">
          {BODY_PART_FILTERS.map((bp) => (
            <button
              key={bp}
              type="button"
              onClick={() => setBodyPartFilter(bp)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                bodyPartFilter === bp
                  ? "bg-orange-500 text-white"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              {bp === "All" ? "All Body Parts" : bp}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 self-start rounded-lg bg-[#12141A] p-1 border border-white/10">
          {DIFFICULTIES.map((diff) => (
            <button
              key={diff}
              type="button"
              onClick={() => setDifficultyFilter(diff)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                difficultyFilter === diff
                  ? "bg-white/15 text-white"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              {diff}
            </button>
          ))}
        </div>
      </div>

      {/* Exercise Grid */}
      {filtered.length === 0 ? (
        <div className="mt-10 rounded-xl border border-white/10 bg-[#12141A] p-10 text-center">
          <p className="text-sm text-zinc-400">
            No exercises match your current body-part or difficulty filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setBodyPartFilter("All");
              setDifficultyFilter("All");
            }}
            className="mt-4 rounded-lg border border-white/15 px-4 py-2 text-xs font-medium text-white hover:bg-white/5 cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((ex) => {
            const activeCardFocus: BodyPartFocus =
              bodyPartFilter !== "All" && ex.bodyParts.includes(bodyPartFilter)
                ? bodyPartFilter
                : ex.primaryFocus;
            const cueText =
              bodyPartFilter !== "All" && ex.bodyPartCues[bodyPartFilter]
                ? ex.bodyPartCues[bodyPartFilter]
                : ex.techniqueGuidance[0];

            return (
              <article
                key={ex.id}
                className="group flex flex-col justify-between rounded-xl border border-white/10 bg-[#12141A] p-5 transition-colors hover:border-orange-500/40"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="font-display text-2xl font-bold tracking-tight text-white">
                      {ex.name}
                    </h2>
                    <span className="font-mono text-xs text-orange-400 tabular-nums shrink-0">
                      {ex.trackingMode === "hold"
                        ? `${ex.defaultDurationSec}s hold`
                        : `${ex.defaultReps} reps`}
                    </span>
                  </div>

                  {/* Unboxed metadata with typographic separators */}
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-zinc-400">
                    <span className="text-orange-300 font-medium">
                      Focus: {activeCardFocus}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{ex.difficulty}</span>
                    <span aria-hidden="true">·</span>
                    <span>{ex.bodyParts.slice(0, 3).join(", ")}</span>
                  </div>

                  <div className="mt-4 rounded-lg bg-[#0A0B0E] p-3 border border-white/5">
                    <ExerciseDemoSvg
                      exerciseId={ex.id}
                      highlightFocus={bodyPartFilter !== "All" ? bodyPartFilter : ex.primaryFocus}
                      className="w-full h-36"
                    />
                  </div>

                  <p className="mt-4 text-xs leading-relaxed text-zinc-300 line-clamp-2">
                    {cueText}
                  </p>
                </div>

                <div className="mt-5 flex items-center gap-2 pt-3 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => openDetail(ex)}
                    className="flex-1 rounded-lg border border-white/15 bg-transparent px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-white/5 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    View Guide
                  </button>
                  <button
                    type="button"
                    onClick={() => onPracticeExercise(ex, activeCardFocus)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-orange-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-orange-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Practice {bodyPartFilter !== "All" ? bodyPartFilter : ""}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Detail Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="exercise-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-white/15 bg-[#12141A] p-6">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2
                  id="exercise-modal-title"
                  className="font-display text-3xl font-extrabold text-white"
                >
                  {selected.name}
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                  <span>{selected.difficulty}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selected.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Target:{" "}
                    {selected.trackingMode === "hold"
                      ? `${selected.defaultDurationSec}s hold`
                      : `${selected.defaultReps} reps`}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close exercise guide"
                className="rounded-lg border border-white/10 p-2 text-zinc-400 hover:text-white hover:bg-white/5 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Interactive Body Part Focus Switcher */}
            <div className="mt-4">
              <div className="text-xs font-semibold text-zinc-300">
                Select Body Part Focus
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {selected.bodyParts.map((bp) => {
                  const active = modalBodyPart === bp;
                  return (
                    <button
                      key={bp}
                      type="button"
                      onClick={() => setModalBodyPart(bp)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? "border-orange-500 bg-orange-500 text-white"
                          : "border-white/10 bg-[#0A0B0E] text-zinc-300 hover:border-white/25"
                      }`}
                    >
                      {bp}
                    </button>
                  );
                })}
              </div>
              {selected.bodyPartCues[modalBodyPart] && (
                <p className="mt-2.5 text-xs leading-relaxed text-orange-300">
                  {modalBodyPart} Focus Cue: {selected.bodyPartCues[modalBodyPart]}
                </p>
              )}
            </div>

            <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-12">
              <div className="md:col-span-5 flex flex-col gap-4">
                <div className="rounded-lg border border-white/10 bg-[#0A0B0E] p-4">
                  <ExerciseDemoSvg
                    exerciseId={selected.id}
                    highlightFocus={modalBodyPart}
                    className="w-full h-48"
                  />
                </div>

                <div className="rounded-lg border border-white/10 bg-[#0A0B0E] p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-orange-400">
                    <Camera className="h-4 w-4 shrink-0" />
                    <span>Camera Positioning</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
                    {selected.cameraAngleTip}
                  </p>
                </div>

                <div className="rounded-lg border border-white/10 bg-[#0A0B0E] p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span>Safety & Scaling</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                    {selected.safetyReminder}
                  </p>
                </div>
              </div>

              <div className="md:col-span-7 flex flex-col gap-5">
                <div>
                  <h3 className="text-sm font-semibold text-white">Step-by-Step Execution</h3>
                  <ol className="mt-2 space-y-2 text-sm text-zinc-300">
                    {selected.instructions.map((step, i) => (
                      <li key={i} className="flex gap-2.5 leading-relaxed">
                        <span className="font-mono text-xs text-orange-400 pt-0.5 tabular-nums">
                          0{i + 1}.
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-white">Technique Focus</h3>
                  <ul className="mt-2 space-y-1.5 text-sm text-zinc-300 list-disc pl-5">
                    {selected.techniqueGuidance.map((cue, i) => (
                      <li key={i} className="leading-relaxed">
                        {cue}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* AI Coach Section */}
                <div className="rounded-lg border border-white/10 bg-[#0A0B0E] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <MessageSquare className="h-4 w-4 text-orange-400" />
                      <span>
                        AI Coach Briefing ({modalBodyPart} · {experienceLevel})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => askAiCoach()}
                      disabled={coachLoading}
                      className="rounded-md bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/15 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                    >
                      {coachLoading ? "Loading..." : "Explain Form"}
                    </button>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (coachQuestion.trim()) askAiCoach(coachQuestion.trim());
                    }}
                    className="mt-3 flex gap-2"
                  >
                    <input
                      type="text"
                      value={coachQuestion}
                      onChange={(e) => setCoachQuestion(e.target.value)}
                      placeholder={`Ask about ${modalBodyPart.toLowerCase()} focus on ${selected.name}...`}
                      className="flex-1 rounded-md border border-white/10 bg-[#12141A] px-3 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={coachLoading || !coachQuestion.trim()}
                      className="rounded-md bg-orange-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-400 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                    >
                      Ask
                    </button>
                  </form>

                  {coachLoading && (
                    <div className="mt-3 flex items-center gap-2 text-xs text-zinc-400">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-orange-400" />
                      <span>Preparing coaching guidance...</span>
                    </div>
                  )}
                  {coachError && (
                    <p className="mt-3 text-xs text-red-400">{coachError}</p>
                  )}
                  {coachReply && !coachLoading && (
                    <p className="mt-3 text-xs leading-relaxed text-zinc-200 whitespace-pre-line">
                      {coachReply}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3 border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg border border-white/15 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-white/5 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = selected;
                  const focus = modalBodyPart;
                  setSelected(null);
                  onPracticeExercise(target, focus);
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-orange-500 to-red-600 px-5 py-2 text-xs font-semibold text-white hover:from-orange-400 hover:to-red-500 cursor-pointer"
              >
                <Play className="h-3.5 w-3.5" />
                Practice {modalBodyPart} With Camera
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
