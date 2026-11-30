import type { WorkoutPlan } from "../types/fitness";

export const WORKOUT_TEMPLATES: WorkoutPlan[] = [
  {
    id: "tpl-beginner-amrap",
    title: "Foundation Engine",
    format: "AMRAP",
    difficulty: "Beginner",
    durationSec: 480, // 8 minutes
    rounds: 0,
    workSec: 0,
    restSec: 15,
    description: "An approachable 8-minute AMRAP focused on squat mechanics, core bracing, and steady conditioning.",
    exercises: [
      { id: "ex-1", exerciseId: "bodyweight-squats", targetValue: 10 },
      { id: "ex-2", exerciseId: "jumping-jacks", targetValue: 20 },
      { id: "ex-3", exerciseId: "planks", targetValue: 20 },
    ],
  },
  {
    id: "tpl-intermediate-emom",
    title: "Minute Grinder",
    format: "EMOM",
    difficulty: "Intermediate",
    durationSec: 600, // 10 minutes
    rounds: 10,
    workSec: 60,
    restSec: 0,
    description: "Every minute on the minute for 10 minutes: alternate between air squats and push-ups, resting with the remaining seconds.",
    exercises: [
      { id: "ex-1", exerciseId: "air-squats", targetValue: 15 },
      { id: "ex-2", exerciseId: "push-ups", targetValue: 10 },
    ],
  },
  {
    id: "tpl-intermediate-fortime",
    title: "Triple Threat Chipper",
    format: "FOR TIME",
    difficulty: "Intermediate",
    durationSec: 720, // 12-min time cap
    rounds: 3,
    workSec: 0,
    restSec: 20,
    description: "Complete 3 crisp rounds as smoothly and steadily as possible within the 12-minute cap.",
    exercises: [
      { id: "ex-1", exerciseId: "air-squats", targetValue: 15 },
      { id: "ex-2", exerciseId: "lunges", targetValue: 12 },
      { id: "ex-3", exerciseId: "sit-ups", targetValue: 15 },
    ],
  },
  {
    id: "tpl-advanced-interval",
    title: "Metcon Surge 40/20",
    format: "INTERVAL",
    difficulty: "Advanced",
    durationSec: 720,
    rounds: 3,
    workSec: 40,
    restSec: 20,
    description: "High-output interval stations: 40 seconds of controlled work followed by 20 seconds of active recovery.",
    exercises: [
      { id: "ex-1", exerciseId: "burpees", targetValue: 12 },
      { id: "ex-2", exerciseId: "mountain-climbers", targetValue: 24 },
      { id: "ex-3", exerciseId: "box-step-ups", targetValue: 14 },
      { id: "ex-4", exerciseId: "push-ups", targetValue: 14 },
    ],
  },
  {
    id: "tpl-beginner-interval",
    title: "Steady Start Intervals",
    format: "INTERVAL",
    difficulty: "Beginner",
    durationSec: 360,
    rounds: 2,
    workSec: 30,
    restSec: 30,
    description: "Balanced 30s work / 30s rest intervals to build confidence with full-body movement patterns.",
    exercises: [
      { id: "ex-1", exerciseId: "air-squats", targetValue: 10 },
      { id: "ex-2", exerciseId: "sit-ups", targetValue: 10 },
      { id: "ex-3", exerciseId: "jumping-jacks", targetValue: 18 },
    ],
  },
  {
    id: "tpl-advanced-amrap",
    title: "Iron Cindy Variant",
    format: "AMRAP",
    difficulty: "Advanced",
    durationSec: 720, // 12 minutes
    rounds: 0,
    workSec: 0,
    restSec: 15,
    description: "Classic bodyweight stamina test: cycle through push-ups, air squats, and burpees for 12 minutes.",
    exercises: [
      { id: "ex-1", exerciseId: "push-ups", targetValue: 12 },
      { id: "ex-2", exerciseId: "air-squats", targetValue: 20 },
      { id: "ex-3", exerciseId: "burpees", targetValue: 8 },
    ],
  },
];
