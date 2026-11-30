import type {
  ExerciseDifficulty,
  ExerciseId,
  WorkoutExerciseItem,
  WorkoutFormat,
  WorkoutPlan,
} from "../types/fitness";
import { EXERCISE_MAP } from "../data/exercises";

const LEVEL_POOLS: Record<ExerciseDifficulty, ExerciseId[]> = {
  Beginner: [
    "air-squats",
    "bodyweight-squats",
    "jumping-jacks",
    "lunges",
    "sit-ups",
    "planks",
  ],
  Intermediate: [
    "air-squats",
    "push-ups",
    "lunges",
    "sit-ups",
    "mountain-climbers",
    "box-step-ups",
    "planks",
    "jumping-jacks",
  ],
  Advanced: [
    "burpees",
    "push-ups",
    "air-squats",
    "mountain-climbers",
    "box-step-ups",
    "lunges",
    "sit-ups",
    "planks",
  ],
};

const LEVEL_SCALE: Record<ExerciseDifficulty, number> = {
  Beginner: 0.75,
  Intermediate: 1.0,
  Advanced: 1.35,
};

export interface GeneratorConfig {
  format: WorkoutFormat;
  difficulty: ExerciseDifficulty;
  durationMinutes: number;
  rounds: number;
  workSec: number;
  restSec: number;
  exerciseCount: number;
}

export function generateWorkoutPlan(config: GeneratorConfig): WorkoutPlan {
  const pool = [...LEVEL_POOLS[config.difficulty]];
  const selectedIds: ExerciseId[] = [];
  while (selectedIds.length < Math.min(config.exerciseCount, pool.length)) {
    const idx = Math.floor(Math.random() * pool.length);
    selectedIds.push(pool.splice(idx, 1)[0]);
  }

  const scale = LEVEL_SCALE[config.difficulty];
  const exercises: WorkoutExerciseItem[] = selectedIds.map((exId, idx) => {
    const def = EXERCISE_MAP[exId];
    const base = def.trackingMode === "hold" ? def.defaultDurationSec : def.defaultReps;
    const targetValue = Math.max(5, Math.round((base * scale) / 2) * 2);
    return {
      id: `gen-${Date.now()}-${idx}`,
      exerciseId: exId,
      targetValue,
    };
  });

  const durationSec =
    config.format === "INTERVAL"
      ? exercises.length * config.rounds * (config.workSec + config.restSec)
      : config.durationMinutes * 60;

  const titleByFormat: Record<WorkoutFormat, string> = {
    AMRAP: `${config.difficulty} ${config.durationMinutes}-Min AMRAP`,
    EMOM: `${config.difficulty} ${config.durationMinutes}-Min EMOM`,
    "FOR TIME": `${config.rounds}-Round ${config.difficulty} For Time`,
    INTERVAL: `${config.workSec}s/${config.restSec}s ${config.difficulty} Intervals`,
  };

  const descByFormat: Record<WorkoutFormat, string> = {
    AMRAP: `Complete as many quality rounds as possible within ${config.durationMinutes} minutes.`,
    EMOM: `Start each station at the top of every minute for ${config.durationMinutes} minutes; use remaining time to rest.`,
    "FOR TIME": `Complete ${config.rounds} full rounds for elapsed time with a ${config.durationMinutes}-minute cap.`,
    INTERVAL: `Alternate ${config.workSec} seconds of focused movement with ${config.restSec} seconds of recovery for ${config.rounds} rounds.`,
  };

  return {
    id: `custom-${Date.now()}`,
    title: titleByFormat[config.format],
    format: config.format,
    difficulty: config.difficulty,
    durationSec,
    rounds: config.format === "AMRAP" ? 0 : config.rounds,
    workSec: config.workSec,
    restSec: config.restSec,
    exercises,
    description: descByFormat[config.format],
  };
}
