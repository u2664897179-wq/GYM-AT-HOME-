import { useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { WORKOUT_TEMPLATES } from "./data/templates";
import {
  clearWorkoutHistory,
  loadSettings,
  loadWorkoutHistory,
  saveSettings,
  saveWorkoutSession,
  updateSessionAiSummary,
} from "./services/storage";
import type {
  AppSettings,
  AppView,
  BodyPartFocus,
  ExerciseDefinition,
  WorkoutPlan,
  WorkoutSessionRecord,
} from "./types/fitness";
import { TopNav } from "./components/TopNav";
import { WorkoutView } from "./components/WorkoutView";
import { ExerciseLibraryView } from "./components/ExerciseLibraryView";
import { WorkoutGeneratorView } from "./components/WorkoutGeneratorView";
import { ProgressView } from "./components/ProgressView";
import { SettingsView } from "./components/SettingsView";

export default function App() {
  const [activeView, setActiveView] = useState<AppView>("workout");
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [history, setHistory] = useState<WorkoutSessionRecord[]>(() =>
    loadWorkoutHistory()
  );
  const [activePlan, setActivePlan] = useState<WorkoutPlan>(WORKOUT_TEMPLATES[0]);
  const [isWorkoutRunning, setIsWorkoutRunning] = useState(false);

  const handleUpdateSettings = (next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
  };

  const handlePracticeExercise = (ex: ExerciseDefinition, bodyPartFocus?: BodyPartFocus) => {
    const focusLabel = bodyPartFocus ?? ex.primaryFocus;
    setActivePlan({
      id: `practice-${ex.id}-${Date.now()}`,
      title: `${ex.name} · ${focusLabel}`,
      format: "FOR TIME",
      difficulty: ex.difficulty,
      durationSec: 600,
      rounds: 1,
      workSec: 0,
      restSec: 0,
      description:
        ex.bodyPartCues[focusLabel] ??
        `Single-movement form and repetition practice for ${ex.name}.`,
      exercises: [
        {
          id: `practice-item-${ex.id}`,
          exerciseId: ex.id,
          targetValue: ex.trackingMode === "hold" ? ex.defaultDurationSec : ex.defaultReps,
          bodyPartFocus: focusLabel,
        },
      ],
    });
    setActiveView("workout");
  };

  const handleStartGeneratedWorkout = (plan: WorkoutPlan) => {
    setActivePlan(plan);
    setActiveView("workout");
  };

  const handleWorkoutSaved = (session: WorkoutSessionRecord) => {
    const updated = saveWorkoutSession(session);
    setHistory(updated);
  };

  const handleUpdateSessionSummary = (sessionId: string, summary: string) => {
    const updated = updateSessionAiSummary(sessionId, summary);
    setHistory(updated);
  };

  const handleClearHistory = () => {
    clearWorkoutHistory();
    setHistory([]);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#0A0B0E] text-[#F4F4F6] flex flex-col">
        <TopNav
          activeView={activeView}
          onNavigate={setActiveView}
          isWorkoutRunning={isWorkoutRunning}
        />

        <main className="flex-1">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeView}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeView === "workout" && (
                <WorkoutView
                  workoutPlan={activePlan}
                  settings={settings}
                  onSelectPlan={setActivePlan}
                  onUpdateSettings={handleUpdateSettings}
                  onWorkoutSaved={handleWorkoutSaved}
                  onUpdateSessionSummary={handleUpdateSessionSummary}
                  onNavigateProgress={() => setActiveView("progress")}
                  onRunningChange={setIsWorkoutRunning}
                />
              )}

              {activeView === "library" && (
                <ExerciseLibraryView
                  experienceLevel={settings.experienceLevel}
                  onPracticeExercise={handlePracticeExercise}
                />
              )}

              {activeView === "generator" && (
                <WorkoutGeneratorView
                  currentWorkout={activePlan}
                  onStartWorkout={handleStartGeneratedWorkout}
                />
              )}

              {activeView === "progress" && (
                <ProgressView
                  history={history}
                  onStartFirstWorkout={() => setActiveView("workout")}
                />
              )}

              {activeView === "settings" && (
                <SettingsView
                  settings={settings}
                  onUpdateSettings={handleUpdateSettings}
                  onClearHistory={handleClearHistory}
                  historyCount={history.length}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </MotionConfig>
  );
}
