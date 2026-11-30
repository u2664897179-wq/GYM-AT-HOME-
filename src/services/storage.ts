import type {
  AppSettings,
  ExerciseId,
  PersonalRecordEntry,
  WorkoutSessionRecord,
} from "../types/fitness";
import { EXERCISE_MAP } from "../data/exercises";

const SETTINGS_KEY = "cf_motion_settings_v1";
const SESSIONS_KEY = "cf_motion_sessions_v1";

export const DEFAULT_SETTINGS: AppSettings = {
  experienceLevel: "beginner",
  preferredCamera: "user",
  audioMode: "voice_and_sfx",
  showSkeleton: true,
  showAngles: true,
  mirrorFrontCamera: true,
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors gracefully
  }
}

export function loadWorkoutHistory(): WorkoutSessionRecord[] {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveWorkoutSession(session: WorkoutSessionRecord): WorkoutSessionRecord[] {
  const history = loadWorkoutHistory();
  const updated = [session, ...history].slice(0, 100);
  try {
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage quota errors gracefully
  }
  return updated;
}

export function updateSessionAiSummary(sessionId: string, aiSummary: string): WorkoutSessionRecord[] {
  const history = loadWorkoutHistory();
  const updated = history.map((item) =>
    item.id === sessionId ? { ...item, aiSummary } : item
  );
  try {
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

export function clearWorkoutHistory(): void {
  try {
    localStorage.removeItem(SESSIONS_KEY);
  } catch {
    // ignore
  }
}

export function computePersonalRecords(history: WorkoutSessionRecord[]): PersonalRecordEntry[] {
  const bestMap = new Map<ExerciseId, PersonalRecordEntry>();

  for (const session of history) {
    for (const ex of session.exercises) {
      if (ex.completedValue <= 0) continue;
      const existing = bestMap.get(ex.exerciseId);
      const def = EXERCISE_MAP[ex.exerciseId];
      if (!existing || ex.completedValue > existing.bestSingleSession) {
        bestMap.set(ex.exerciseId, {
          exerciseId: ex.exerciseId,
          exerciseName: def?.name ?? ex.name,
          trackingMode: ex.trackingMode,
          bestSingleSession: ex.completedValue,
          achievedAt: session.endedAt,
        });
      }
    }
  }

  return Array.from(bestMap.values()).sort((a, b) => b.bestSingleSession - a.bestSingleSession);
}

export interface DayActivityPoint {
  dateKey: string;
  dayLabel: string;
  workouts: number;
  reps: number;
  minutes: number;
}

export function computeWeeklyActivity(history: WorkoutSessionRecord[]): DayActivityPoint[] {
  const days: DayActivityPoint[] = [];
  const now = new Date();

  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - offset);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;
    const label = d.toLocaleDateString(undefined, { weekday: "short" });
    days.push({ dateKey: key, dayLabel: label, workouts: 0, reps: 0, minutes: 0 });
  }

  const dayMap = new Map(days.map((d) => [d.dateKey, d]));
  for (const s of history) {
    const d = new Date(s.endedAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;
    const bucket = dayMap.get(key);
    if (bucket) {
      bucket.workouts += 1;
      bucket.reps += s.totalCompletedReps;
      bucket.minutes += Math.max(1, Math.round(s.durationSec / 60));
    }
  }

  return days;
}

export interface TechniqueStat {
  message: string;
  count: number;
  lastExercise: string;
  lastSeen: number;
}

export function computeTechniqueHistory(history: WorkoutSessionRecord[]): TechniqueStat[] {
  const map = new Map<string, TechniqueStat>();
  for (const s of history) {
    for (const ev of s.feedbackEvents) {
      const existing = map.get(ev.message);
      if (!existing) {
        map.set(ev.message, {
          message: ev.message,
          count: 1,
          lastExercise: ev.exerciseName,
          lastSeen: ev.timestamp,
        });
      } else {
        existing.count += 1;
        if (ev.timestamp > existing.lastSeen) {
          existing.lastSeen = ev.timestamp;
          existing.lastExercise = ev.exerciseName;
        }
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count);
}
