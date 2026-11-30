import { useCallback, useEffect, useRef, useState } from "react";
import type { PoseLandmarker } from "@mediapipe/tasks-vision";
import {
  Camera,
  RefreshCw,
  Pause,
  Play,
  Square,
  SkipForward,
  AlertTriangle,
  CheckCircle2,
  MessageSquare,
  Loader2,
  Send,
  Volume2,
  VolumeX,
} from "lucide-react";
import { EXERCISE_MAP, EXERCISES } from "../data/exercises";
import { WORKOUT_TEMPLATES } from "../data/templates";
import { coachAudio } from "../services/coachAudio";
import {
  createPoseLandmarker,
  drawPoseSkeleton,
  ExerciseRepTracker,
} from "../services/poseAnalyzer";
import type {
  AppSettings,
  CompletedExerciseLog,
  ExerciseDefinition,
  FrameQuality,
  MovementPhase,
  TechniqueFeedbackEvent,
  WorkoutPlan,
  WorkoutSessionRecord,
} from "../types/fitness";
import { ExerciseDemoSvg } from "./ExerciseDemoSvg";

interface WorkoutViewProps {
  workoutPlan: WorkoutPlan;
  settings: AppSettings;
  onSelectPlan: (plan: WorkoutPlan) => void;
  onUpdateSettings: (next: AppSettings) => void;
  onWorkoutSaved: (session: WorkoutSessionRecord) => void;
  onUpdateSessionSummary: (sessionId: string, summary: string) => void;
  onNavigateProgress: () => void;
  onRunningChange: (running: boolean) => void;
}

type ScreenStage = "setup" | "active" | "summary";

const STUDIO_BACKDROP = "/src/assets/images/crossfit_studio_backdrop_1796055725514.jpg";

function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function WorkoutView({
  workoutPlan,
  settings,
  onSelectPlan,
  onUpdateSettings,
  onWorkoutSaved,
  onUpdateSessionSummary,
  onNavigateProgress,
  onRunningChange,
}: WorkoutViewProps) {
  const [stage, setStage] = useState<ScreenStage>("setup");
  const [cameraFacing, setCameraFacing] = useState<"user" | "environment">(
    settings.preferredCamera
  );
  const [cameraStatus, setCameraStatus] = useState<
    "idle" | "requesting" | "ready" | "error"
  >("idle");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [modelStatus, setModelStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [modelError, setModelError] = useState<string | null>(null);

  // Active workout UI state
  const [isPaused, setIsPaused] = useState(false);
  const [isResting, setIsResting] = useState(false);
  const [restSecondsLeft, setRestSecondsLeft] = useState(0);
  const [workoutTimerSec, setWorkoutTimerSec] = useState(0);
  const [emomMinuteLeft, setEmomMinuteLeft] = useState(60);
  const [currentExIndex, setCurrentExIndex] = useState(0);
  const [currentRound, setCurrentRound] = useState(1);
  const [currentReps, setCurrentReps] = useState(0);
  const [totalRepsDone, setTotalRepsDone] = useState(0);
  const [repPulse, setRepPulse] = useState(false);

  // Live pose & coaching state
  const [frameQuality, setFrameQuality] = useState<FrameQuality>("initializing");
  const [frameMessage, setFrameMessage] = useState("Positioning camera...");
  const [movementPhase, setMovementPhase] = useState<MovementPhase>("ready");
  const [liveAngle, setLiveAngle] = useState<{ label: string; value: number | null }>({
    label: "Joint",
    value: null,
  });
  const [liveFeedback, setLiveFeedback] = useState<{
    message: string;
    severity: "info" | "caution";
  } | null>(null);
  const [coachBanner, setCoachBanner] = useState<string>(
    "Step back until your full body is visible. Start when ready!"
  );

  // Quick AI coach chat during workout
  const [coachOpen, setCoachOpen] = useState(false);
  const [coachQuestion, setCoachQuestion] = useState("");
  const [coachAnswer, setCoachAnswer] = useState<string | null>(null);
  const [coachLoading, setCoachLoading] = useState(false);

  // Summary state
  const [savedSession, setSavedSession] = useState<WorkoutSessionRecord | null>(null);
  const [aiReviewLoading, setAiReviewLoading] = useState(false);
  const [aiReviewError, setAiReviewError] = useState<string | null>(null);

  // Refs for real-time loops
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  const trackerRef = useRef<ExerciseRepTracker>(
    new ExerciseRepTracker(workoutPlan.exercises[0]?.exerciseId ?? "air-squats")
  );
  const rafRef = useRef<number>(0);
  const lastVideoTimeRef = useRef<number>(-1);
  const holdAccumulatorRef = useRef<number>(0);

  // Mutable live workout state ref to prevent stale closures inside rAF & interval
  const liveRef = useRef({
    stage: "setup" as ScreenStage,
    isPaused: false,
    isResting: false,
    restLeft: 0,
    elapsedSec: 0,
    emomMinuteLeft: 60,
    exIdx: 0,
    round: 1,
    reps: 0,
    totalReps: 0,
    startedAt: 0,
    perExerciseCompleted: new Map<string, number>(),
    feedbackEvents: [] as TechniqueFeedbackEvent[],
  });

  const currentItem = workoutPlan.exercises[currentExIndex] ?? workoutPlan.exercises[0];
  const currentDef = EXERCISE_MAP[currentItem.exerciseId];
  const nextIndex =
    workoutPlan.exercises.length > 1
      ? (currentExIndex + 1) % workoutPlan.exercises.length
      : 0;
  const nextItem =
    workoutPlan.exercises.length > 1 || workoutPlan.format === "AMRAP" || currentRound < workoutPlan.rounds
      ? workoutPlan.exercises[nextIndex]
      : null;
  const nextDef = nextItem ? EXERCISE_MAP[nextItem.exerciseId] : null;

  const stopCameraAndLoop = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    coachAudio.stopSpeech();
  }, []);

  useEffect(() => {
    return () => {
      stopCameraAndLoop();
      if (landmarkerRef.current) {
        landmarkerRef.current.close();
        landmarkerRef.current = null;
      }
    };
  }, [stopCameraAndLoop]);

  const startCameraStream = useCallback(
    async (facing: "user" | "environment") => {
      setCameraStatus("requesting");
      setCameraError(null);

      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraStatus("error");
        setCameraError("Camera access is not supported in this browser environment.");
        return false;
      }

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraStatus("ready");
        return true;
      } catch (err) {
        const name = err instanceof Error ? err.name : "";
        let msg = "Could not access the camera. Check device permissions and try again.";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          msg = "Camera permission was denied. Allow camera access in your browser bar and retry.";
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          msg = "No camera device was detected on this system.";
        }
        setCameraStatus("error");
        setCameraError(msg);
        return false;
      }
    },
    []
  );

  const ensurePoseModel = useCallback(async () => {
    if (landmarkerRef.current) {
      setModelStatus("ready");
      return landmarkerRef.current;
    }
    setModelStatus("loading");
    setModelError(null);
    try {
      const lm = await createPoseLandmarker();
      landmarkerRef.current = lm;
      setModelStatus("ready");
      return lm;
    } catch (err) {
      setModelStatus("error");
      setModelError(
        err instanceof Error
          ? err.message
          : "Failed to load MediaPipe Pose Landmarker."
      );
      return null;
    }
  }, []);

  const fetchPostWorkoutReview = useCallback(
    async (session: WorkoutSessionRecord) => {
      setAiReviewLoading(true);
      setAiReviewError(null);
      try {
        const feedbackCounts: Record<string, number> = {};
        for (const ev of session.feedbackEvents) {
          feedbackCounts[ev.message] = (feedbackCounts[ev.message] || 0) + 1;
        }
        const res = await fetch("/api/coach/review", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            workoutTitle: session.workoutTitle,
            format: session.format,
            durationSec: session.durationSec,
            completedReps: session.totalCompletedReps,
            targetReps: session.totalTargetReps,
            exercises: session.exercises.map((e) => ({
              name: e.name,
              completedReps: e.completedValue,
              targetReps: e.targetValue,
              trackingMode: e.trackingMode,
            })),
            feedbackCounts,
            experienceLevel: settings.experienceLevel,
            completed: session.completed,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Unable to generate AI coach summary.");
        }
        const updated = { ...session, aiSummary: data.summary };
        setSavedSession(updated);
        onUpdateSessionSummary(session.id, data.summary);
      } catch (err) {
        setAiReviewError(
          err instanceof Error ? err.message : "Failed to load AI coach summary."
        );
      } finally {
        setAiReviewLoading(false);
      }
    },
    [settings.experienceLevel, onUpdateSessionSummary]
  );

  const finishWorkout = useCallback(
    (completed: boolean) => {
      stopCameraAndLoop();
      onRunningChange(false);

      const s = liveRef.current;
      s.stage = "summary";

      const completedLogs: CompletedExerciseLog[] = workoutPlan.exercises.map((item) => {
        const def = EXERCISE_MAP[item.exerciseId];
        return {
          exerciseId: item.exerciseId,
          name: def.name,
          trackingMode: def.trackingMode,
          targetValue: item.targetValue * Math.max(1, workoutPlan.rounds || 1),
          completedValue: s.perExerciseCompleted.get(item.exerciseId) ?? 0,
        };
      });

      const totalTarget = completedLogs.reduce((acc, e) => acc + e.targetValue, 0);
      const durationSec = Math.max(1, s.elapsedSec);

      const record: WorkoutSessionRecord = {
        id: `session-${Date.now()}`,
        workoutTitle: workoutPlan.title,
        format: workoutPlan.format,
        startedAt: s.startedAt || Date.now() - durationSec * 1000,
        endedAt: Date.now(),
        durationSec,
        completed,
        totalCompletedReps: s.totalReps,
        totalTargetReps: totalTarget,
        roundsCompleted: completed ? Math.max(1, s.round) : Math.max(0, s.round - 1),
        exercises: completedLogs,
        feedbackEvents: s.feedbackEvents,
      };

      coachAudio.playWorkoutComplete(settings.audioMode);
      coachAudio.speak(
        completed
          ? "Workout complete! Great effort. Take time to catch your breath and hydrate."
          : "Session saved. Good work listening to your body and pacing safely.",
        settings.audioMode,
        "high"
      );

      onWorkoutSaved(record);
      setSavedSession(record);
      setStage("summary");
      fetchPostWorkoutReview(record);
    },
    [
      stopCameraAndLoop,
      onRunningChange,
      workoutPlan,
      settings.audioMode,
      onWorkoutSaved,
      fetchPostWorkoutReview,
    ]
  );

  const advanceToNextExercise = useCallback(
    (skipRest = false) => {
      const s = liveRef.current;
      const totalExercises = workoutPlan.exercises.length;
      const isLastInRound = s.exIdx + 1 >= totalExercises;

      if (workoutPlan.format === "FOR TIME" && isLastInRound && s.round >= workoutPlan.rounds) {
        finishWorkout(true);
        return;
      }

      if (workoutPlan.format === "INTERVAL" && isLastInRound && s.round >= workoutPlan.rounds) {
        finishWorkout(true);
        return;
      }

      // Transition to rest if configured and not skipped
      const restDuration =
        workoutPlan.format === "INTERVAL" ? workoutPlan.restSec : workoutPlan.restSec;
      if (!skipRest && restDuration > 0 && !s.isResting) {
        s.isResting = true;
        s.restLeft = restDuration;
        setIsResting(true);
        setRestSecondsLeft(restDuration);
        coachAudio.playRestChime(settings.audioMode);
        coachAudio.speak(
          `Rest for ${restDuration} seconds. Catch your breath and shake out your limbs.`,
          settings.audioMode,
          "high"
        );
        setCoachBanner("Active recovery: breathe steadily and hydrate if needed.");
        return;
      }

      // Move to next station
      s.isResting = false;
      s.restLeft = 0;
      setIsResting(false);
      setRestSecondsLeft(0);

      if (isLastInRound) {
        s.exIdx = 0;
        s.round += 1;
      } else {
        s.exIdx += 1;
      }
      s.reps = 0;
      holdAccumulatorRef.current = 0;

      const nextEx = workoutPlan.exercises[s.exIdx];
      const nextDef = EXERCISE_MAP[nextEx.exerciseId];
      trackerRef.current.reset(nextEx.exerciseId, nextEx.bodyPartFocus);

      setCurrentExIndex(s.exIdx);
      setCurrentRound(s.round);
      setCurrentReps(0);
      setMovementPhase("ready");
      setLiveFeedback(null);
      setCoachBanner(`Up now: ${nextDef.name}. ${nextDef.techniqueGuidance[0]}`);
      coachAudio.playGoHorn(settings.audioMode);
      coachAudio.speak(
        `Begin ${nextDef.name}. ${
          nextDef.trackingMode === "hold"
            ? `Hold for ${nextEx.targetValue} seconds.`
            : `${nextEx.targetValue} reps.`
        }`,
        settings.audioMode,
        "high"
      );
    },
    [workoutPlan, finishWorkout, settings.audioMode]
  );

  const handleStartWorkout = async () => {
    const now = Date.now();
    const firstEx = workoutPlan.exercises[0];
    const firstDef = EXERCISE_MAP[firstEx.exerciseId];

    liveRef.current = {
      stage: "active",
      isPaused: false,
      isResting: false,
      restLeft: 0,
      elapsedSec: 0,
      emomMinuteLeft: 60,
      exIdx: 0,
      round: 1,
      reps: 0,
      totalReps: 0,
      startedAt: now,
      perExerciseCompleted: new Map(),
      feedbackEvents: [],
    };
    holdAccumulatorRef.current = 0;
    trackerRef.current.reset(firstEx.exerciseId, firstEx.bodyPartFocus);

    setStage("active");
    onRunningChange(true);
    setIsPaused(false);
    setIsResting(false);
    setCurrentExIndex(0);
    setCurrentRound(1);
    setCurrentReps(0);
    setTotalRepsDone(0);
    setWorkoutTimerSec(
      workoutPlan.format === "AMRAP" || workoutPlan.format === "EMOM"
        ? workoutPlan.durationSec
        : workoutPlan.format === "INTERVAL"
          ? workoutPlan.workSec
          : 0
    );
    setEmomMinuteLeft(60);
    setLiveFeedback(null);
    setSavedSession(null);
    setCoachBanner(`Starting with ${firstDef.name}. ${firstDef.techniqueGuidance[0]}`);

    const camOk = await startCameraStream(cameraFacing);
    if (camOk) {
      await ensurePoseModel();
      coachAudio.playGoHorn(settings.audioMode);
      coachAudio.speak(
        `Starting ${workoutPlan.title}. First movement: ${firstDef.name}. Move at a controlled pace.`,
        settings.audioMode,
        "high"
      );
    }
  };

  const handleFlipCamera = async () => {
    const nextFacing = cameraFacing === "user" ? "environment" : "user";
    setCameraFacing(nextFacing);
    onUpdateSettings({ ...settings, preferredCamera: nextFacing });
    if (stage === "active") {
      await startCameraStream(nextFacing);
    }
  };

  // 1-second workout clock loop
  useEffect(() => {
    if (stage !== "active") return;

    const timer = window.setInterval(() => {
      const s = liveRef.current;
      if (s.stage !== "active" || s.isPaused) return;

      s.elapsedSec += 1;

      if (s.isResting) {
        s.restLeft -= 1;
        setRestSecondsLeft(Math.max(0, s.restLeft));
        if (s.restLeft > 0 && s.restLeft <= 3) {
          coachAudio.playCountdownPip(settings.audioMode);
        }
        if (s.restLeft <= 0) {
          if (workoutPlan.format === "EMOM") {
            // EMOM transitions when minute finishes
          } else {
            advanceToNextExercise(true);
          }
        }
      }

      if (workoutPlan.format === "AMRAP") {
        const remaining = Math.max(0, workoutPlan.durationSec - s.elapsedSec);
        setWorkoutTimerSec(remaining);
        if (remaining > 0 && remaining <= 3) {
          coachAudio.playCountdownPip(settings.audioMode);
        }
        if (remaining <= 0) {
          finishWorkout(true);
        }
      } else if (workoutPlan.format === "FOR TIME") {
        setWorkoutTimerSec(s.elapsedSec);
        if (workoutPlan.durationSec > 0 && s.elapsedSec >= workoutPlan.durationSec) {
          finishWorkout(true);
        }
      } else if (workoutPlan.format === "EMOM") {
        const totalRemaining = Math.max(0, workoutPlan.durationSec - s.elapsedSec);
        setWorkoutTimerSec(totalRemaining);

        s.emomMinuteLeft -= 1;
        if (s.emomMinuteLeft <= 3 && s.emomMinuteLeft > 0) {
          coachAudio.playCountdownPip(settings.audioMode);
        }

        if (totalRemaining <= 0) {
          finishWorkout(true);
          return;
        }

        if (s.emomMinuteLeft <= 0) {
          s.emomMinuteLeft = 60;
          setEmomMinuteLeft(60);
          s.isResting = false;
          setIsResting(false);
          s.exIdx = (s.exIdx + 1) % workoutPlan.exercises.length;
          s.round += 1;
          s.reps = 0;
          holdAccumulatorRef.current = 0;
          const nextEx = workoutPlan.exercises[s.exIdx];
          const nextDef = EXERCISE_MAP[nextEx.exerciseId];
          trackerRef.current.reset(nextEx.exerciseId, nextEx.bodyPartFocus);
          setCurrentExIndex(s.exIdx);
          setCurrentRound(s.round);
          setCurrentReps(0);
          coachAudio.playGoHorn(settings.audioMode);
          coachAudio.speak(`New minute! ${nextDef.name}.`, settings.audioMode, "high");
        } else {
          setEmomMinuteLeft(s.emomMinuteLeft);
        }
      } else if (workoutPlan.format === "INTERVAL") {
        // Track interval work countdown when not resting
        if (!s.isResting) {
          setWorkoutTimerSec((prev) => {
            const nextVal = prev - 1;
            if (nextVal > 0 && nextVal <= 3) {
              coachAudio.playCountdownPip(settings.audioMode);
            }
            if (nextVal <= 0) {
              setTimeout(() => advanceToNextExercise(false), 0);
              return workoutPlan.workSec;
            }
            return nextVal;
          });
        } else {
          setWorkoutTimerSec(s.restLeft);
        }
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [stage, workoutPlan, settings.audioMode, finishWorkout, advanceToNextExercise]);

  // Real-time PoseLandmarker requestAnimationFrame loop
  useEffect(() => {
    if (stage !== "active" || cameraStatus !== "ready" || modelStatus !== "ready") {
      return;
    }

    let cancelled = false;

    const processFrame = () => {
      if (cancelled) return;

      const video = videoRef.current;
      const canvas = canvasRef.current;
      const landmarker = landmarkerRef.current;
      const s = liveRef.current;

      if (video && canvas && landmarker && video.readyState >= 2) {
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth || 1280;
          canvas.height = video.videoHeight || 720;
        }

        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
        }

        if (video.currentTime !== lastVideoTimeRef.current) {
          lastVideoTimeRef.current = video.currentTime;
          const nowMs = performance.now();
          const result = landmarker.detectForVideo(video, nowMs);
          const landmarks = result.landmarks?.[0];

          const mirrored =
            cameraFacing === "user" && settings.mirrorFrontCamera;

          if (!s.isPaused && !s.isResting) {
            const analysis = trackerRef.current.analyze(landmarks, nowMs);
            setFrameQuality(analysis.frameQuality);
            setFrameMessage(analysis.frameMessage);
            setMovementPhase(analysis.phase);
            setLiveAngle({
              label: analysis.primaryAngleLabel,
              value: analysis.primaryAngleDeg,
            });

            if (analysis.feedbackMessage) {
              setLiveFeedback({
                message: analysis.feedbackMessage,
                severity: analysis.feedbackSeverity,
              });
              const activeEx = workoutPlan.exercises[s.exIdx];
              const activeDef = EXERCISE_MAP[activeEx.exerciseId];
              s.feedbackEvents.push({
                id: `fb-${Date.now()}`,
                exerciseId: activeEx.exerciseId,
                exerciseName: activeDef.name,
                message: analysis.feedbackMessage,
                timestamp: Date.now(),
              });
              coachAudio.speakTechniqueCue(
                analysis.feedbackMessage,
                settings.audioMode,
                settings.experienceLevel
              );
            }

            const activeEx = workoutPlan.exercises[s.exIdx];
            const activeDef = EXERCISE_MAP[activeEx.exerciseId];

            if (activeDef.trackingMode === "hold" && analysis.holdDeltaSec > 0) {
              holdAccumulatorRef.current += analysis.holdDeltaSec;
              const wholeSec = Math.floor(holdAccumulatorRef.current);
              if (wholeSec > s.reps) {
                const diff = wholeSec - s.reps;
                s.reps = wholeSec;
                s.totalReps += diff;
                s.perExerciseCompleted.set(
                  activeEx.exerciseId,
                  (s.perExerciseCompleted.get(activeEx.exerciseId) ?? 0) + diff
                );
                setCurrentReps(s.reps);
                setTotalRepsDone(s.totalReps);

                if (wholeSec % 10 === 0 && wholeSec < activeEx.targetValue) {
                  coachAudio.speak(`${wholeSec} seconds`, settings.audioMode, "normal");
                }
                if (
                  workoutPlan.format !== "INTERVAL" &&
                  s.reps >= activeEx.targetValue
                ) {
                  if (workoutPlan.format === "EMOM") {
                    s.isResting = true;
                    s.restLeft = s.emomMinuteLeft;
                    setIsResting(true);
                    setRestSecondsLeft(s.emomMinuteLeft);
                    coachAudio.playRestChime(settings.audioMode);
                    coachAudio.speak("Hold complete! Rest for the remainder of the minute.", settings.audioMode, "high");
                  } else {
                    advanceToNextExercise(false);
                  }
                }
              }
            } else if (analysis.repCompletedThisFrame) {
              s.reps += 1;
              s.totalReps += 1;
              s.perExerciseCompleted.set(
                activeEx.exerciseId,
                (s.perExerciseCompleted.get(activeEx.exerciseId) ?? 0) + 1
              );
              setCurrentReps(s.reps);
              setTotalRepsDone(s.totalReps);
              setRepPulse(true);
              setTimeout(() => setRepPulse(false), 180);

              coachAudio.announceRep(
                s.reps,
                activeEx.targetValue,
                settings.audioMode,
                settings.experienceLevel
              );

              if (
                workoutPlan.format !== "INTERVAL" &&
                s.reps >= activeEx.targetValue
              ) {
                if (workoutPlan.format === "EMOM") {
                  s.isResting = true;
                  s.restLeft = s.emomMinuteLeft;
                  setIsResting(true);
                  setRestSecondsLeft(s.emomMinuteLeft);
                  coachAudio.playRestChime(settings.audioMode);
                  coachAudio.speak("Target hit! Rest until the next minute.", settings.audioMode, "high");
                } else {
                  advanceToNextExercise(false);
                }
              }
            }

            if (ctx && landmarks && settings.showSkeleton) {
              const activeEx = workoutPlan.exercises[s.exIdx];
              drawPoseSkeleton(ctx, landmarks, canvas.width, canvas.height, {
                mirrored,
                showAngles: settings.showAngles,
                angleValue: analysis.primaryAngleDeg,
                angleLabel: analysis.primaryAngleLabel,
                hasCaution: analysis.feedbackSeverity === "caution" && !!analysis.feedbackMessage,
                phase: analysis.phase,
                bodyPartFocus: activeEx?.bodyPartFocus,
              });
            }
          } else if (ctx && landmarks && settings.showSkeleton) {
            const activeEx = workoutPlan.exercises[s.exIdx];
            drawPoseSkeleton(ctx, landmarks, canvas.width, canvas.height, {
              mirrored,
              showAngles: false,
              angleValue: null,
              angleLabel: "",
              hasCaution: false,
              phase: "ready",
              bodyPartFocus: activeEx?.bodyPartFocus,
            });
          }
        }
      }

      rafRef.current = requestAnimationFrame(processFrame);
    };

    rafRef.current = requestAnimationFrame(processFrame);
    return () => {
      cancelled = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [
    stage,
    cameraStatus,
    modelStatus,
    cameraFacing,
    settings,
    workoutPlan,
    advanceToNextExercise,
  ]);

  const togglePause = () => {
    const next = !isPaused;
    liveRef.current.isPaused = next;
    setIsPaused(next);
    if (next) {
      coachAudio.speak("Workout paused. Take a breath whenever you need.", settings.audioMode, "high");
    } else {
      coachAudio.speak("Resuming workout.", settings.audioMode, "high");
    }
  };

  const askCoachQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!coachQuestion.trim()) return;
    setCoachLoading(true);
    setCoachAnswer(null);
    try {
      const res = await fetch("/api/coach/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: coachQuestion.trim(),
          experienceLevel: settings.experienceLevel,
          activeExerciseName: currentDef.name,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to reach AI Coach.");
      setCoachAnswer(data.reply);
      setCoachQuestion("");
    } catch (err) {
      setCoachAnswer(
        err instanceof Error ? err.message : "Could not reach AI coach right now."
      );
    } finally {
      setCoachLoading(false);
    }
  };

  const handleQuickPractice = (ex: ExerciseDefinition) => {
    onSelectPlan({
      id: `quick-${ex.id}`,
      title: `${ex.name} Practice`,
      format: "FOR TIME",
      difficulty: ex.difficulty,
      durationSec: 600,
      rounds: 1,
      workSec: 0,
      restSec: 0,
      description: `Focused technique and repetition practice for ${ex.name}.`,
      exercises: [
        {
          id: `q-${ex.id}`,
          exerciseId: ex.id,
          targetValue: ex.trackingMode === "hold" ? ex.defaultDurationSec : ex.defaultReps,
        },
      ],
    });
  };

  const cycleAudioMode = () => {
    const nextMode =
      settings.audioMode === "voice_and_sfx"
        ? "sfx_only"
        : settings.audioMode === "sfx_only"
          ? "muted"
          : "voice_and_sfx";
    onUpdateSettings({ ...settings, audioMode: nextMode });
  };

  // ==================== STAGE 1: SETUP ====================
  if (stage === "setup") {
    return (
      <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
          {/* Left Hero / Camera Launch Card */}
          <div className="lg:col-span-7 relative overflow-hidden rounded-xl border border-white/10 bg-[#12141A] min-h-[420px] flex flex-col justify-between">
            <img
              src={STUDIO_BACKDROP}
              alt="Dark CrossFit training floor with kettlebells and rack"
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover opacity-55"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = "none";
              }}
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#0A0B0E] via-[#0A0B0E]/75 to-[#0A0B0E]/40"
            />

            <div className="relative z-10 p-6 sm:p-8 flex flex-col justify-between h-full gap-8">
              <div>
                <div className="text-xs font-medium text-orange-400">
                  Real-Time Motion Capture · Local Browser Processing
                </div>
                <h1 className="mt-2 font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white max-w-xl [text-wrap:balance]">
                  {workoutPlan.title}
                </h1>
                <p className="mt-3 text-sm text-zinc-300 max-w-xl leading-relaxed">
                  {workoutPlan.description}
                </p>

                <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-zinc-300">
                  <span className="font-mono text-orange-400">{workoutPlan.format}</span>
                  <span aria-hidden="true">·</span>
                  <span>{workoutPlan.difficulty}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {Math.round(workoutPlan.durationSec / 60)} min
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{workoutPlan.exercises.length} movements</span>
                </div>
              </div>

              {/* Camera Setup & Launch Controls */}
              <div className="space-y-4 border-t border-white/10 pt-5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs text-zinc-300">
                  <div className="rounded-lg bg-[#0A0B0E]/80 border border-white/10 p-3">
                    <div className="font-semibold text-white">01. Distance</div>
                    <p className="mt-1 text-zinc-400">
                      Stand 6–8 ft back so head, hips, knees, and feet remain visible.
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#0A0B0E]/80 border border-white/10 p-3">
                    <div className="font-semibold text-white">02. Lighting</div>
                    <p className="mt-1 text-zinc-400">
                      Avoid strong backlighting behind you so landmarks track accurately.
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#0A0B0E]/80 border border-white/10 p-3">
                    <div className="font-semibold text-white">03. Privacy</div>
                    <p className="mt-1 text-zinc-400">
                      All pose detection runs locally. Video is never uploaded or stored.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="inline-flex rounded-lg border border-white/15 bg-[#0A0B0E]/90 p-1">
                    <button
                      type="button"
                      onClick={() => setCameraFacing("user")}
                      className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        cameraFacing === "user"
                          ? "bg-white/15 text-white"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      Front Camera
                    </button>
                    <button
                      type="button"
                      onClick={() => setCameraFacing("environment")}
                      className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        cameraFacing === "environment"
                          ? "bg-white/15 text-white"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      Rear Camera
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleStartWorkout}
                    className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-orange-500 to-red-600 px-6 py-3 text-sm font-semibold text-white hover:from-orange-400 hover:to-red-500 transition-all cursor-pointer whitespace-nowrap"
                  >
                    <Camera className="h-4 w-4" />
                    Enable Camera & Start Workout
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Active Workout Sequence & Quick Switcher */}
          <div className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-white/10 bg-[#12141A] p-6">
            <div>
              <div className="flex items-baseline justify-between">
                <h2 className="font-display text-2xl font-bold text-white">
                  Movement Lineup
                </h2>
                <span className="text-xs text-zinc-400">
                  Coach level: <span className="text-orange-400 capitalize">{settings.experienceLevel}</span>
                </span>
              </div>

              <div className="mt-4 divide-y divide-white/10">
                {workoutPlan.exercises.map((item, idx) => {
                  const def = EXERCISE_MAP[item.exerciseId];
                  return (
                    <div key={item.id} className="flex items-center justify-between py-3">
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs text-orange-400 tabular-nums">
                          0{idx + 1}
                        </span>
                        <div>
                          <div className="text-sm font-semibold text-white">
                            {def.name}
                            {item.bodyPartFocus && (
                              <span className="ml-2 text-xs font-medium text-orange-400">
                                · {item.bodyPartFocus}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-zinc-400">{def.cameraAngleTip}</div>
                        </div>
                      </div>
                      <span className="font-mono text-sm font-semibold text-white tabular-nums shrink-0 ml-3">
                        {item.targetValue}{" "}
                        <span className="text-xs text-zinc-400 font-normal">
                          {def.trackingMode === "hold" ? "sec" : "reps"}
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Quick WOD / Single Movement Switcher */}
              <div className="mt-6 border-t border-white/10 pt-5">
                <div className="text-xs font-semibold text-zinc-300">
                  Switch Template or Single-Movement Drill
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {WORKOUT_TEMPLATES.slice(0, 4).map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => onSelectPlan(tpl)}
                      className={`rounded-md border px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${
                        workoutPlan.id === tpl.id
                          ? "border-orange-500 bg-orange-500/15 text-white"
                          : "border-white/10 bg-[#0A0B0E] text-zinc-400 hover:text-white"
                      }`}
                    >
                      {tpl.title}
                    </button>
                  ))}
                </div>

                <div className="mt-3">
                  <select
                    aria-label="Quick single exercise practice"
                    defaultValue=""
                    onChange={(e) => {
                      const ex = EXERCISES.find((item) => item.id === e.target.value);
                      if (ex) handleQuickPractice(ex);
                    }}
                    className="w-full rounded-lg border border-white/10 bg-[#0A0B0E] px-3 py-2 text-xs text-zinc-300 focus:border-orange-500 focus:outline-none"
                  >
                    <option value="" disabled>
                      Or select a single movement to practice...
                    </option>
                    {EXERCISES.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name} ({ex.difficulty})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="mt-6 rounded-lg border border-white/10 bg-[#0A0B0E] p-3 flex items-center gap-3">
              <div className="w-20 shrink-0">
                <ExerciseDemoSvg
                  exerciseId={workoutPlan.exercises[0].exerciseId}
                  highlightFocus={workoutPlan.exercises[0].bodyPartFocus ?? "All"}
                  className="w-full h-16"
                />
              </div>
              <div className="text-xs text-zinc-400">
                <span className="font-semibold text-white">First Up: </span>
                {EXERCISE_MAP[workoutPlan.exercises[0].exerciseId].name} —{" "}
                {EXERCISE_MAP[workoutPlan.exercises[0].exerciseId].techniqueGuidance[0]}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== STAGE 2: ACTIVE WORKOUT ====================
  if (stage === "active") {
    const mirrorVideo = cameraFacing === "user" && settings.mirrorFrontCamera;
    const phaseLabel =
      movementPhase === "hold_active"
        ? "Hold Steady"
        : movementPhase === "hold_paused"
          ? "Adjust Form"
          : movementPhase.charAt(0).toUpperCase() + movementPhase.slice(1);

    return (
      <div className="mx-auto max-w-[1440px] px-4 py-4 sm:px-6">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch">
          {/* Large Live Camera Viewport */}
          <div className="lg:col-span-8 relative overflow-hidden rounded-xl border border-white/15 bg-[#050608] aspect-video lg:aspect-auto lg:min-h-[600px]">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`h-full w-full object-cover ${mirrorVideo ? "-scale-x-100" : ""}`}
            />
            <canvas
              ref={canvasRef}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            />

            {/* Top Overlay Strip */}
            <div className="absolute inset-x-0 top-0 z-10 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-b from-black/80 via-black/40 to-transparent p-4">
              <div className="flex items-center gap-2.5 text-xs">
                {cameraStatus === "ready" && (
                  <span
                    className={`inline-block h-2 w-2 rounded-full ${
                      frameQuality === "clear" ? "bg-emerald-400" : "bg-amber-400"
                    }`}
                    aria-hidden="true"
                  />
                )}
                <span className="font-medium text-white">
                  {cameraStatus === "requesting"
                    ? "Requesting camera access..."
                    : modelStatus === "loading"
                      ? "Loading MediaPipe Pose Landmarker..."
                      : frameMessage}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={cycleAudioMode}
                  aria-label="Toggle coach audio mode"
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-black/65 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-black/85 cursor-pointer"
                >
                  {settings.audioMode === "muted" ? (
                    <VolumeX className="h-3.5 w-3.5 text-zinc-400" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5 text-orange-400" />
                  )}
                  <span className="hidden sm:inline">
                    {settings.audioMode === "voice_and_sfx"
                      ? "Voice + Audio"
                      : settings.audioMode === "sfx_only"
                        ? "Audio Only"
                        : "Muted"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleFlipCamera}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-black/65 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-black/85 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Flip Camera
                </button>
              </div>
            </div>

            {/* Out-of-frame / Poor Lighting / Error Recovery Overlay */}
            {(cameraStatus === "error" || modelStatus === "error") && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/85 p-6 text-center">
                <div className="max-w-md space-y-3">
                  <AlertTriangle className="mx-auto h-10 w-10 text-amber-400" />
                  <h2 className="font-display text-2xl font-bold text-white">
                    {cameraStatus === "error" ? "Camera Unavailable" : "Pose Tracker Error"}
                  </h2>
                  <p className="text-xs leading-relaxed text-zinc-300">
                    {cameraError || modelError}
                  </p>
                  <div className="flex items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => startCameraStream(cameraFacing).then(() => ensurePoseModel())}
                      className="rounded-lg bg-orange-500 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-400 cursor-pointer"
                    >
                      Retry Camera
                    </button>
                    <button
                      type="button"
                      onClick={handleFlipCamera}
                      className="rounded-lg border border-white/15 px-4 py-2 text-xs font-medium text-white hover:bg-white/5 cursor-pointer"
                    >
                      Try {cameraFacing === "user" ? "Rear" : "Front"} Camera
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Rest Timer Overlay */}
            {isResting && !isPaused && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/70 backdrop-blur-[2px] p-6">
                <div className="max-w-sm w-full rounded-xl border border-orange-500/40 bg-[#12141A]/95 p-6 text-center">
                  <div className="text-xs font-semibold text-orange-400">Rest Interval</div>
                  <div className="mt-2 font-mono text-6xl font-bold text-white tabular-nums">
                    {formatClock(restSecondsLeft)}
                  </div>
                  <p className="mt-3 text-xs text-zinc-300">
                    Catch your breath, sip water, and prepare for{" "}
                    <span className="font-semibold text-white">
                      {nextDef ? nextDef.name : currentDef.name}
                    </span>
                    .
                  </p>
                  {workoutPlan.format !== "EMOM" && (
                    <button
                      type="button"
                      onClick={() => advanceToNextExercise(true)}
                      className="mt-5 rounded-lg bg-orange-500 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-400 cursor-pointer"
                    >
                      Skip Rest
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Paused Overlay */}
            {isPaused && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/75 backdrop-blur-sm p-6 text-center">
                <div className="max-w-sm space-y-4">
                  <div className="font-display text-4xl font-extrabold text-white">
                    Session Paused
                  </div>
                  <p className="text-xs text-zinc-300">
                    Take your time. Resume whenever you feel steady and ready to move.
                  </p>
                  <div className="flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={togglePause}
                      className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-5 py-2.5 text-xs font-semibold text-white hover:bg-orange-400 cursor-pointer"
                    >
                      <Play className="h-4 w-4" />
                      Resume
                    </button>
                    <button
                      type="button"
                      onClick={() => finishWorkout(false)}
                      className="rounded-lg border border-white/15 px-4 py-2.5 text-xs font-medium text-white hover:bg-white/5 cursor-pointer"
                    >
                      Finish Early
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Bottom Live Feedback Bar over Camera */}
            {cameraStatus === "ready" && (liveFeedback || frameQuality !== "clear") && (
              <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/85 via-black/50 to-transparent p-4">
                <div
                  className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium ${
                    frameQuality !== "clear"
                      ? "border-amber-500/40 bg-amber-950/80 text-amber-200"
                      : liveFeedback?.severity === "caution"
                        ? "border-red-500/45 bg-red-950/80 text-red-100"
                        : "border-emerald-500/35 bg-emerald-950/80 text-emerald-100"
                  }`}
                >
                  {frameQuality !== "clear" ? (
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-orange-400" />
                  )}
                  <span>
                    {frameQuality !== "clear" ? frameMessage : liveFeedback?.message}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Right HUD Telemetry & Controls Panel */}
          <div className="lg:col-span-4 flex flex-col justify-between rounded-xl border border-white/10 bg-[#12141A] p-5 gap-4">
            <div className="space-y-4">
              {/* Workout Header & Timer */}
              <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <div className="text-xs text-zinc-400">
                    {workoutPlan.format} · Round {currentRound}
                    {workoutPlan.rounds > 0 ? `/${workoutPlan.rounds}` : ""}
                  </div>
                  <h2 className="font-display text-2xl font-bold text-white leading-tight">
                    {workoutPlan.title}
                  </h2>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[11px] text-zinc-400">
                    {workoutPlan.format === "FOR TIME"
                      ? "Elapsed"
                      : workoutPlan.format === "EMOM"
                        ? "Minute Clock"
                        : workoutPlan.format === "INTERVAL"
                          ? isResting
                            ? "Rest"
                            : "Work"
                          : "Remaining"}
                  </div>
                  <div className="font-mono text-3xl font-bold text-white tabular-nums">
                    {workoutPlan.format === "EMOM"
                      ? formatClock(emomMinuteLeft)
                      : formatClock(workoutTimerSec)}
                  </div>
                </div>
              </div>

              {/* Current Exercise & Giant Counter */}
              <div className="rounded-xl border border-white/10 bg-[#0A0B0E] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-orange-400">
                    Current Exercise · {currentItem.bodyPartFocus ?? currentDef.primaryFocus} Focus
                  </span>
                  <span className="font-mono text-xs text-zinc-400">
                    Phase: {phaseLabel}
                  </span>
                </div>
                <div className="mt-1 font-display text-3xl font-extrabold text-white">
                  {currentDef.name}
                </div>

                <div className="mt-4 flex items-baseline justify-between">
                  <div
                    className={`font-mono text-6xl font-bold tabular-nums transition-transform duration-150 ${
                      repPulse ? "scale-105 text-orange-400" : "text-white"
                    }`}
                  >
                    {currentReps}
                    <span className="text-2xl text-zinc-500 font-medium">
                      /{currentItem.targetValue}
                    </span>
                  </div>
                  <div className="text-right text-xs text-zinc-400">
                    <div>{currentDef.trackingMode === "hold" ? "Hold Seconds" : "Completed Reps"}</div>
                    {liveAngle.value !== null && (
                      <div className="mt-1 font-mono text-zinc-300 tabular-nums">
                        {liveAngle.label}: {Math.round(liveAngle.value)}°
                      </div>
                    )}
                  </div>
                </div>

                {/* Progress bar */}
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-gradient-to-r from-orange-500 to-red-500 transition-all duration-150"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((currentReps / Math.max(1, currentItem.targetValue)) * 100)
                      )}%`,
                    }}
                  />
                </div>
              </div>

              {/* Next Exercise Preview */}
              <div className="flex items-center justify-between rounded-lg border border-white/10 bg-[#0A0B0E] px-4 py-3 text-xs">
                <span className="text-zinc-400">Next Exercise</span>
                <span className="font-semibold text-white">
                  {nextDef && nextItem
                    ? `${nextDef.name} · ${nextItem.targetValue} ${
                        nextDef.trackingMode === "hold" ? "sec" : "reps"
                      }`
                    : "Final Station"}
                </span>
              </div>

              {/* Coach Cue + Quick Ask */}
              <div className="rounded-lg border border-white/10 bg-[#0A0B0E] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-orange-400">
                    AI Motion Coach
                  </span>
                  <button
                    type="button"
                    onClick={() => setCoachOpen((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs text-zinc-300 hover:text-white cursor-pointer"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    {coachOpen ? "Hide Q&A" : "Ask Coach"}
                  </button>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
                  {coachBanner}
                </p>

                {coachOpen && (
                  <div className="mt-3 border-t border-white/10 pt-3">
                    <form onSubmit={askCoachQuestion} className="flex gap-2">
                      <input
                        type="text"
                        value={coachQuestion}
                        onChange={(e) => setCoachQuestion(e.target.value)}
                        placeholder={`Ask about ${currentDef.name}...`}
                        className="flex-1 rounded-md border border-white/10 bg-[#12141A] px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={coachLoading || !coachQuestion.trim()}
                        aria-label="Send question to coach"
                        className="rounded-md bg-orange-500 px-2.5 py-1.5 text-white hover:bg-orange-400 disabled:opacity-40 cursor-pointer"
                      >
                        {coachLoading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Send className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </form>
                    {coachAnswer && (
                      <p className="mt-2 text-xs leading-relaxed text-zinc-200">
                        {coachAnswer}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Session Controls */}
            <div className="space-y-2.5 border-t border-white/10 pt-4">
              <div className="flex items-center justify-between text-xs text-zinc-400 px-1">
                <span>Session Total</span>
                <span className="font-mono text-white tabular-nums">
                  {totalRepsDone} reps/sec
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={togglePause}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#0A0B0E] px-3 py-2.5 text-xs font-semibold text-white hover:bg-white/5 cursor-pointer"
                >
                  {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                  {isPaused ? "Resume" : "Pause"}
                </button>

                <button
                  type="button"
                  onClick={() => advanceToNextExercise(true)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#0A0B0E] px-3 py-2.5 text-xs font-semibold text-white hover:bg-white/5 cursor-pointer"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  Next
                </button>

                <button
                  type="button"
                  onClick={() => finishWorkout(false)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-red-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
                >
                  <Square className="h-3.5 w-3.5" />
                  Finish
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== STAGE 3: SUMMARY ====================
  return (
    <div className="mx-auto max-w-[960px] px-4 py-8 sm:px-6">
      <div className="rounded-xl border border-white/10 bg-[#12141A] p-6 sm:p-8">
        <div className="border-b border-white/10 pb-5">
          <div className="text-xs font-medium text-orange-400">
            {savedSession?.completed ? "Workout Completed" : "Workout Finished"} ·{" "}
            {savedSession?.format}
          </div>
          <h1 className="mt-1 font-display text-4xl font-extrabold text-white">
            {savedSession?.workoutTitle}
          </h1>
        </div>

        {/* Metrics Row */}
        <div className="mt-6 grid grid-cols-3 gap-4">
          <div className="rounded-lg border border-white/10 bg-[#0A0B0E] p-4">
            <div className="text-xs text-zinc-400">Duration</div>
            <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
              {formatClock(savedSession?.durationSec ?? 0)}
            </div>
          </div>
          <div className="rounded-lg border border-white/10 bg-[#0A0B0E] p-4">
            <div className="text-xs text-zinc-400">Completed Reps / Sec</div>
            <div className="mt-1 font-mono text-2xl font-bold text-orange-400 tabular-nums">
              {savedSession?.totalCompletedReps ?? 0}
            </div>
          </div>
          <div className="rounded-lg border border-white/10 bg-[#0A0B0E] p-4">
            <div className="text-xs text-zinc-400">Rounds</div>
            <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
              {savedSession?.roundsCompleted ?? 0}
            </div>
          </div>
        </div>

        {/* Exercise Breakdown */}
        <div className="mt-6">
          <h2 className="text-sm font-semibold text-white">Movement Breakdown</h2>
          <div className="mt-3 divide-y divide-white/10 rounded-lg border border-white/10 bg-[#0A0B0E] px-4">
            {savedSession?.exercises.map((ex, i) => (
              <div key={i} className="flex items-center justify-between py-3 text-sm">
                <span className="text-zinc-200">{ex.name}</span>
                <span className="font-mono text-orange-400 tabular-nums">
                  {ex.completedValue} / {ex.targetValue}{" "}
                  {ex.trackingMode === "hold" ? "sec" : "reps"}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* AI Coach Debrief */}
        <div className="mt-6 rounded-lg border border-white/10 bg-[#0A0B0E] p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-orange-400">
              AI Coach Debrief ({settings.experienceLevel})
            </h2>
            {savedSession && !aiReviewLoading && (
              <button
                type="button"
                onClick={() => fetchPostWorkoutReview(savedSession)}
                className="text-xs text-zinc-400 hover:text-white cursor-pointer"
              >
                Refresh Feedback
              </button>
            )}
          </div>

          {aiReviewLoading && (
            <div className="mt-3 flex items-center gap-2 text-xs text-zinc-400">
              <Loader2 className="h-4 w-4 animate-spin text-orange-400" />
              <span>Analyzing workout performance and technique notes...</span>
            </div>
          )}

          {aiReviewError && (
            <p className="mt-3 text-xs text-red-400">{aiReviewError}</p>
          )}

          {savedSession?.aiSummary && !aiReviewLoading && (
            <p className="mt-3 text-sm leading-relaxed text-zinc-200 whitespace-pre-line">
              {savedSession.aiSummary}
            </p>
          )}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-white/10 pt-5">
          <button
            type="button"
            onClick={() => setStage("setup")}
            className="rounded-lg border border-white/15 px-4 py-2 text-xs font-medium text-white hover:bg-white/5 cursor-pointer"
          >
            Back to Launcher
          </button>
          <button
            type="button"
            onClick={onNavigateProgress}
            className="rounded-lg bg-gradient-to-r from-orange-500 to-red-600 px-5 py-2 text-xs font-semibold text-white hover:from-orange-400 hover:to-red-500 cursor-pointer"
          >
            View Progress Dashboard
          </button>
        </div>
      </div>
    </div>
  );
}
