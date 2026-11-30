export type AppView = "workout" | "library" | "generator" | "progress" | "settings";

export type ExperienceLevel = "beginner" | "intermediate" | "advanced";

export type ExerciseDifficulty = "Beginner" | "Intermediate" | "Advanced";

export type ExerciseCategory =
  | "Lower Body"
  | "Upper Body"
  | "Full Body"
  | "Core"
  | "Conditioning";

export type TrackingMode = "reps" | "hold";

export type ExerciseId =
  | "air-squats"
  | "push-ups"
  | "lunges"
  | "burpees"
  | "jumping-jacks"
  | "planks"
  | "sit-ups"
  | "mountain-climbers"
  | "box-step-ups"
  | "bodyweight-squats";

export type BodyPartFocus =
  | "Right Leg"
  | "Left Leg"
  | "Hips"
  | "Glutes"
  | "Shoulders"
  | "Chest"
  | "Arms"
  | "Core";

export interface ExerciseDefinition {
  id: ExerciseId;
  name: string;
  category: ExerciseCategory;
  difficulty: ExerciseDifficulty;
  trackingMode: TrackingMode;
  defaultReps: number;
  defaultDurationSec: number;
  primaryFocus: BodyPartFocus;
  bodyParts: BodyPartFocus[];
  bodyPartCues: Partial<Record<BodyPartFocus, string>>;
  targetMuscles: string[];
  cameraAngleTip: string;
  instructions: string[];
  techniqueGuidance: string[];
  safetyReminder: string;
}

export type WorkoutFormat = "AMRAP" | "EMOM" | "FOR TIME" | "INTERVAL";

export interface WorkoutExerciseItem {
  id: string;
  exerciseId: ExerciseId;
  targetValue: number; // reps or hold seconds
  bodyPartFocus?: BodyPartFocus;
}

export interface WorkoutPlan {
  id: string;
  title: string;
  format: WorkoutFormat;
  difficulty: ExerciseDifficulty;
  durationSec: number; // total time for AMRAP, time cap for FOR TIME, or total EMOM minutes * 60
  rounds: number; // used for FOR TIME, EMOM, INTERVAL
  workSec: number; // used for INTERVAL
  restSec: number; // rest between exercises/rounds or INTERVAL rest
  exercises: WorkoutExerciseItem[];
  description: string;
}

export type AudioMode = "voice_and_sfx" | "sfx_only" | "muted";

export interface AppSettings {
  experienceLevel: ExperienceLevel;
  preferredCamera: "user" | "environment";
  audioMode: AudioMode;
  showSkeleton: boolean;
  showAngles: boolean;
  mirrorFrontCamera: boolean;
}

export interface TechniqueFeedbackEvent {
  id: string;
  exerciseId: ExerciseId;
  exerciseName: string;
  message: string;
  timestamp: number;
}

export interface CompletedExerciseLog {
  exerciseId: ExerciseId;
  name: string;
  trackingMode: TrackingMode;
  targetValue: number;
  completedValue: number;
}

export interface WorkoutSessionRecord {
  id: string;
  workoutTitle: string;
  format: WorkoutFormat;
  startedAt: number;
  endedAt: number;
  durationSec: number;
  completed: boolean;
  totalCompletedReps: number;
  totalTargetReps: number;
  roundsCompleted: number;
  exercises: CompletedExerciseLog[];
  feedbackEvents: TechniqueFeedbackEvent[];
  aiSummary?: string;
}

export interface PersonalRecordEntry {
  exerciseId: ExerciseId;
  exerciseName: string;
  trackingMode: TrackingMode;
  bestSingleSession: number;
  achievedAt: number;
}

export type FrameQuality = "clear" | "out_of_frame" | "low_visibility" | "initializing";

export type MovementPhase = "ready" | "descending" | "bottom" | "ascending" | "hold_active" | "hold_paused";

export interface PoseAnalysisResult {
  frameQuality: FrameQuality;
  frameMessage: string;
  phase: MovementPhase;
  repCompletedThisFrame: boolean;
  holdDeltaSec: number;
  primaryAngleDeg: number | null;
  primaryAngleLabel: string;
  feedbackMessage: string | null;
  feedbackSeverity: "info" | "caution";
  detectedLandmarksCount: number;
}
