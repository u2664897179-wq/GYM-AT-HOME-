import {
  FilesetResolver,
  PoseLandmarker,
  type NormalizedLandmark,
} from "@mediapipe/tasks-vision";
import type {
  BodyPartFocus,
  ExerciseId,
  MovementPhase,
  PoseAnalysisResult,
} from "../types/fitness";

export const POSE_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

export const LANDMARK = {
  NOSE: 0,
  LEFT_EAR: 7,
  RIGHT_EAR: 8,
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
  LEFT_HEEL: 29,
  RIGHT_HEEL: 30,
  LEFT_FOOT_INDEX: 31,
  RIGHT_FOOT_INDEX: 32,
} as const;

const SKELETON_CONNECTIONS: Array<[number, number]> = [
  // Head & Neck
  [LANDMARK.LEFT_EAR, LANDMARK.NOSE],
  [LANDMARK.RIGHT_EAR, LANDMARK.NOSE],
  // Torso
  [LANDMARK.LEFT_SHOULDER, LANDMARK.RIGHT_SHOULDER],
  [LANDMARK.LEFT_SHOULDER, LANDMARK.LEFT_HIP],
  [LANDMARK.RIGHT_SHOULDER, LANDMARK.RIGHT_HIP],
  [LANDMARK.LEFT_HIP, LANDMARK.RIGHT_HIP],
  // Arms
  [LANDMARK.LEFT_SHOULDER, LANDMARK.LEFT_ELBOW],
  [LANDMARK.LEFT_ELBOW, LANDMARK.LEFT_WRIST],
  [LANDMARK.RIGHT_SHOULDER, LANDMARK.RIGHT_ELBOW],
  [LANDMARK.RIGHT_ELBOW, LANDMARK.RIGHT_WRIST],
  // Legs
  [LANDMARK.LEFT_HIP, LANDMARK.LEFT_KNEE],
  [LANDMARK.LEFT_KNEE, LANDMARK.LEFT_ANKLE],
  [LANDMARK.RIGHT_HIP, LANDMARK.RIGHT_KNEE],
  [LANDMARK.RIGHT_KNEE, LANDMARK.RIGHT_ANKLE],
  // Feet
  [LANDMARK.LEFT_ANKLE, LANDMARK.LEFT_HEEL],
  [LANDMARK.LEFT_HEEL, LANDMARK.LEFT_FOOT_INDEX],
  [LANDMARK.LEFT_ANKLE, LANDMARK.LEFT_FOOT_INDEX],
  [LANDMARK.RIGHT_ANKLE, LANDMARK.RIGHT_HEEL],
  [LANDMARK.RIGHT_HEEL, LANDMARK.RIGHT_FOOT_INDEX],
  [LANDMARK.RIGHT_ANKLE, LANDMARK.RIGHT_FOOT_INDEX],
];

const TRACKED_JOINTS = [
  LANDMARK.NOSE,
  LANDMARK.LEFT_SHOULDER,
  LANDMARK.RIGHT_SHOULDER,
  LANDMARK.LEFT_ELBOW,
  LANDMARK.RIGHT_ELBOW,
  LANDMARK.LEFT_WRIST,
  LANDMARK.RIGHT_WRIST,
  LANDMARK.LEFT_HIP,
  LANDMARK.RIGHT_HIP,
  LANDMARK.LEFT_KNEE,
  LANDMARK.RIGHT_KNEE,
  LANDMARK.LEFT_ANKLE,
  LANDMARK.RIGHT_ANKLE,
  LANDMARK.LEFT_FOOT_INDEX,
  LANDMARK.RIGHT_FOOT_INDEX,
];

export async function createPoseLandmarker(): Promise<PoseLandmarker> {
  let vision;
  try {
    vision = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
  } catch {
    vision = await FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm"
    );
  }

  try {
    return await PoseLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: POSE_MODEL_URL,
        delegate: "GPU",
      },
      runningMode: "VIDEO",
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
  } catch {
    return await PoseLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: POSE_MODEL_URL,
        delegate: "CPU",
      },
      runningMode: "VIDEO",
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
  }
}

export function calculateAngle(
  a: NormalizedLandmark,
  b: NormalizedLandmark,
  c: NormalizedLandmark
): number {
  const radians =
    Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
  let deg = Math.abs((radians * 180) / Math.PI);
  if (deg > 180) deg = 360 - deg;
  return deg;
}

function avgPoint(a: NormalizedLandmark, b: NormalizedLandmark): NormalizedLandmark {
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    z: (a.z + b.z) / 2,
    visibility: Math.min(a.visibility ?? 0, b.visibility ?? 0),
  };
}

function isLandmarkVisible(lm: NormalizedLandmark | undefined, threshold = 0.42): boolean {
  if (!lm) return false;
  const vis = lm.visibility ?? 1;
  return vis >= threshold;
}

function isInFrame(lm: NormalizedLandmark | undefined): boolean {
  if (!lm) return false;
  return lm.x >= 0.02 && lm.x <= 0.98 && lm.y >= 0.02 && lm.y <= 0.98;
}

export interface SkeletonDrawOptions {
  mirrored: boolean;
  showAngles: boolean;
  angleValue: number | null;
  angleLabel: string;
  hasCaution: boolean;
  phase: MovementPhase;
  bodyPartFocus?: BodyPartFocus;
}

function getFocusLandmarks(focus?: BodyPartFocus): Set<number> {
  switch (focus) {
    case "Right Leg":
      return new Set([
        LANDMARK.RIGHT_HIP,
        LANDMARK.RIGHT_KNEE,
        LANDMARK.RIGHT_ANKLE,
        LANDMARK.RIGHT_HEEL,
        LANDMARK.RIGHT_FOOT_INDEX,
      ]);
    case "Left Leg":
      return new Set([
        LANDMARK.LEFT_HIP,
        LANDMARK.LEFT_KNEE,
        LANDMARK.LEFT_ANKLE,
        LANDMARK.LEFT_HEEL,
        LANDMARK.LEFT_FOOT_INDEX,
      ]);
    case "Hips":
    case "Glutes":
      return new Set([
        LANDMARK.LEFT_HIP,
        LANDMARK.RIGHT_HIP,
        LANDMARK.LEFT_KNEE,
        LANDMARK.RIGHT_KNEE,
      ]);
    case "Shoulders":
      return new Set([
        LANDMARK.LEFT_SHOULDER,
        LANDMARK.RIGHT_SHOULDER,
        LANDMARK.LEFT_ELBOW,
        LANDMARK.RIGHT_ELBOW,
      ]);
    case "Chest":
      return new Set([
        LANDMARK.LEFT_SHOULDER,
        LANDMARK.RIGHT_SHOULDER,
        LANDMARK.LEFT_HIP,
        LANDMARK.RIGHT_HIP,
      ]);
    case "Arms":
      return new Set([
        LANDMARK.LEFT_SHOULDER,
        LANDMARK.RIGHT_SHOULDER,
        LANDMARK.LEFT_ELBOW,
        LANDMARK.RIGHT_ELBOW,
        LANDMARK.LEFT_WRIST,
        LANDMARK.RIGHT_WRIST,
      ]);
    case "Core":
      return new Set([
        LANDMARK.LEFT_SHOULDER,
        LANDMARK.RIGHT_SHOULDER,
        LANDMARK.LEFT_HIP,
        LANDMARK.RIGHT_HIP,
      ]);
    default:
      return new Set();
  }
}

export function drawPoseSkeleton(
  ctx: CanvasRenderingContext2D,
  landmarks: NormalizedLandmark[],
  width: number,
  height: number,
  options: SkeletonDrawOptions
): void {
  if (!landmarks || landmarks.length === 0) return;

  const mapX = (nx: number) => (options.mirrored ? (1 - nx) * width : nx * width);
  const mapY = (ny: number) => ny * height;

  const lineColor = options.hasCaution
    ? "rgba(239, 68, 68, 0.9)"
    : options.phase === "bottom" || options.phase === "hold_active"
      ? "rgba(16, 185, 129, 0.92)"
      : "rgba(249, 115, 22, 0.9)";

  const focusSet = getFocusLandmarks(options.bodyPartFocus);
  const hasFocus = focusSet.size > 0;

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Draw anatomical segments
  for (const [startIdx, endIdx] of SKELETON_CONNECTIONS) {
    const a = landmarks[startIdx];
    const b = landmarks[endIdx];
    if (!isLandmarkVisible(a, 0.35) || !isLandmarkVisible(b, 0.35)) continue;

    const isFocusedSeg = hasFocus && focusSet.has(startIdx) && focusSet.has(endIdx);
    ctx.beginPath();
    ctx.moveTo(mapX(a.x), mapY(a.y));
    ctx.lineTo(mapX(b.x), mapY(b.y));
    ctx.strokeStyle = isFocusedSeg
      ? "#FACC15"
      : hasFocus
        ? "rgba(255, 255, 255, 0.35)"
        : lineColor;
    ctx.lineWidth = isFocusedSeg ? 5.5 : 3.5;
    ctx.stroke();
  }

  // Draw head-to-mid-shoulder neck line
  const nose = landmarks[LANDMARK.NOSE];
  const ls = landmarks[LANDMARK.LEFT_SHOULDER];
  const rs = landmarks[LANDMARK.RIGHT_SHOULDER];
  if (isLandmarkVisible(nose, 0.35) && isLandmarkVisible(ls, 0.35) && isLandmarkVisible(rs, 0.35)) {
    const midShoulder = avgPoint(ls, rs);
    ctx.beginPath();
    ctx.moveTo(mapX(nose.x), mapY(nose.y));
    ctx.lineTo(mapX(midShoulder.x), mapY(midShoulder.y));
    ctx.strokeStyle = hasFocus ? "rgba(255, 255, 255, 0.35)" : lineColor;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // Draw tracked joint dots
  for (const idx of TRACKED_JOINTS) {
    const lm = landmarks[idx];
    if (!isLandmarkVisible(lm, 0.35)) continue;
    const x = mapX(lm.x);
    const y = mapY(lm.y);
    const isFocusedJoint = hasFocus && focusSet.has(idx);

    if (isFocusedJoint) {
      ctx.beginPath();
      ctx.arc(x, y, 10, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(249, 115, 22, 0.28)";
      ctx.fill();
    }

    ctx.beginPath();
    ctx.arc(x, y, isFocusedJoint ? 6.5 : idx === LANDMARK.NOSE ? 6 : 5, 0, Math.PI * 2);
    ctx.fillStyle = "#0A0B0E";
    ctx.fill();
    ctx.lineWidth = isFocusedJoint ? 3 : 2.5;
    ctx.strokeStyle = isFocusedJoint
      ? "#F97316"
      : idx === LANDMARK.NOSE
        ? "#FFFFFF"
        : hasFocus
          ? "rgba(255, 255, 255, 0.4)"
          : lineColor;
    ctx.stroke();
  }

  // Draw live primary angle badge near mid-hip or mid-shoulder
  if (options.showAngles && options.angleValue !== null) {
    const lh = landmarks[LANDMARK.LEFT_HIP];
    const rh = landmarks[LANDMARK.RIGHT_HIP];
    const anchor = isLandmarkVisible(lh, 0.35) && isLandmarkVisible(rh, 0.35) ? avgPoint(lh, rh) : ls;
    if (anchor) {
      const ax = Math.min(Math.max(mapX(anchor.x) + 18, 16), width - 130);
      const ay = Math.min(Math.max(mapY(anchor.y) - 12, 28), height - 20);
      const label = `${options.angleLabel}: ${Math.round(options.angleValue)}°`;
      ctx.font = "600 12px 'JetBrains Mono', monospace";
      const textWidth = ctx.measureText(label).width;
      ctx.fillStyle = "rgba(10, 11, 14, 0.82)";
      ctx.fillRect(ax - 6, ay - 14, textWidth + 12, 22);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
      ctx.lineWidth = 1;
      ctx.strokeRect(ax - 6, ay - 14, textWidth + 12, 22);
      ctx.fillStyle = "#F4F4F6";
      ctx.fillText(label, ax, ay + 1);
    }
  }

  ctx.restore();
}

export class ExerciseRepTracker {
  private exerciseId: ExerciseId;
  private bodyPartFocus?: BodyPartFocus;
  private phase: MovementPhase = "ready";
  private smoothedAngle: number | null = null;
  private smoothedSecondary: number | null = null;
  private extremeAngleInAttempt = 180;
  private bottomReached = false;
  private phaseEnteredAt = 0;
  private lastFrameAt = 0;
  private lastFeedbackAt = 0;
  private lastFeedbackText: string | null = null;
  private activeClimberSide: "left" | "right" | null = null;
  private baselineStandingHipY: number | null = null;
  private burpeePlankReached = false;

  constructor(exerciseId: ExerciseId, bodyPartFocus?: BodyPartFocus) {
    this.exerciseId = exerciseId;
    this.bodyPartFocus = bodyPartFocus;
  }

  reset(exerciseId?: ExerciseId, bodyPartFocus?: BodyPartFocus) {
    if (exerciseId) this.exerciseId = exerciseId;
    this.bodyPartFocus = bodyPartFocus;
    this.phase = "ready";
    this.smoothedAngle = null;
    this.smoothedSecondary = null;
    this.extremeAngleInAttempt = 180;
    this.bottomReached = false;
    this.phaseEnteredAt = 0;
    this.lastFrameAt = 0;
    this.activeClimberSide = null;
    this.baselineStandingHipY = null;
    this.burpeePlankReached = false;
  }

  private smooth(prev: number | null, next: number, alpha = 0.5): number {
    return prev === null ? next : prev * (1 - alpha) + next * alpha;
  }

  private emitFeedback(
    now: number,
    message: string,
    cooldownMs = 4200
  ): string | null {
    if (now - this.lastFeedbackAt < cooldownMs) return null;
    if (message === this.lastFeedbackText && now - this.lastFeedbackAt < cooldownMs * 1.5) {
      return null;
    }
    this.lastFeedbackAt = now;
    this.lastFeedbackText = message;
    return message;
  }

  private getRequiredIndices(ex: ExerciseId): number[] {
    switch (ex) {
      case "push-ups":
      case "planks":
      case "mountain-climbers":
        return [
          LANDMARK.LEFT_SHOULDER,
          LANDMARK.RIGHT_SHOULDER,
          LANDMARK.LEFT_ELBOW,
          LANDMARK.LEFT_HIP,
          LANDMARK.LEFT_ANKLE,
        ];
      case "sit-ups":
        return [
          LANDMARK.LEFT_SHOULDER,
          LANDMARK.LEFT_HIP,
          LANDMARK.LEFT_KNEE,
        ];
      default:
        return [
          LANDMARK.LEFT_SHOULDER,
          LANDMARK.RIGHT_SHOULDER,
          LANDMARK.LEFT_HIP,
          LANDMARK.RIGHT_HIP,
          LANDMARK.LEFT_KNEE,
          LANDMARK.RIGHT_KNEE,
          LANDMARK.LEFT_ANKLE,
          LANDMARK.RIGHT_ANKLE,
        ];
    }
  }

  analyze(landmarks: NormalizedLandmark[] | undefined, nowMs: number): PoseAnalysisResult {
    const dtSec = this.lastFrameAt > 0 ? Math.min(0.15, (nowMs - this.lastFrameAt) / 1000) : 0.033;
    this.lastFrameAt = nowMs;

    if (!landmarks || landmarks.length < 33) {
      return {
        frameQuality: "out_of_frame",
        frameMessage: "No athlete detected. Step into the camera frame.",
        phase: this.phase,
        repCompletedThisFrame: false,
        holdDeltaSec: 0,
        primaryAngleDeg: null,
        primaryAngleLabel: "Angle",
        feedbackMessage: null,
        feedbackSeverity: "info",
        detectedLandmarksCount: 0,
      };
    }

    const visibleTotal = TRACKED_JOINTS.filter((idx) => isLandmarkVisible(landmarks[idx], 0.4)).length;
    const reqIndices = this.getRequiredIndices(this.exerciseId);
    const reqVisible = reqIndices.filter((idx) => isLandmarkVisible(landmarks[idx], 0.42));
    const reqInFrame = reqIndices.filter((idx) => isInFrame(landmarks[idx]));

    if (reqInFrame.length < Math.ceil(reqIndices.length * 0.7)) {
      return {
        frameQuality: "out_of_frame",
        frameMessage: "Move slightly further back so your body stays inside the camera frame.",
        phase: this.phase,
        repCompletedThisFrame: false,
        holdDeltaSec: 0,
        primaryAngleDeg: null,
        primaryAngleLabel: "Angle",
        feedbackMessage: null,
        feedbackSeverity: "info",
        detectedLandmarksCount: visibleTotal,
      };
    }

    if (reqVisible.length < Math.ceil(reqIndices.length * 0.7)) {
      return {
        frameQuality: "low_visibility",
        frameMessage: "Camera view is unclear. Improve lighting or adjust your angle.",
        phase: this.phase,
        repCompletedThisFrame: false,
        holdDeltaSec: 0,
        primaryAngleDeg: null,
        primaryAngleLabel: "Angle",
        feedbackMessage: null,
        feedbackSeverity: "info",
        detectedLandmarksCount: visibleTotal,
      };
    }

    // Extract clear landmarks
    const ls = landmarks[LANDMARK.LEFT_SHOULDER];
    const rs = landmarks[LANDMARK.RIGHT_SHOULDER];
    const le = landmarks[LANDMARK.LEFT_ELBOW];
    const re = landmarks[LANDMARK.RIGHT_ELBOW];
    const lw = landmarks[LANDMARK.LEFT_WRIST];
    const rw = landmarks[LANDMARK.RIGHT_WRIST];
    const lh = landmarks[LANDMARK.LEFT_HIP];
    const rh = landmarks[LANDMARK.RIGHT_HIP];
    const lk = landmarks[LANDMARK.LEFT_KNEE];
    const rk = landmarks[LANDMARK.RIGHT_KNEE];
    const la = landmarks[LANDMARK.LEFT_ANKLE];
    const ra = landmarks[LANDMARK.RIGHT_ANKLE];

    const midShoulder = avgPoint(ls, rs);
    const midHip = avgPoint(lh, rh);
    const midKnee = avgPoint(lk, rk);
    const midAnkle = avgPoint(la, ra);

    let repCompleted = false;
    let holdDelta = 0;
    let primaryAngle: number | null = null;
    let angleLabel = "Joint";
    let feedback: string | null = null;
    let severity: "info" | "caution" = "info";

    switch (this.exerciseId) {
      case "air-squats":
      case "bodyweight-squats": {
        const leftKnee = calculateAngle(lh, lk, la);
        const rightKnee = calculateAngle(rh, rk, ra);
        const rawKnee = (leftKnee + rightKnee) / 2;
        const kneeAngle = this.smooth(this.smoothedAngle, rawKnee);
        this.smoothedAngle = kneeAngle;

        const torsoAngle = calculateAngle(midShoulder, midHip, midKnee);
        primaryAngle = kneeAngle;
        angleLabel = "Knee";

        // Check knee valgus (knees collapsing inward relative to ankles when facing camera)
        const ankleWidth = Math.abs(la.x - ra.x);
        const kneeWidth = Math.abs(lk.x - rk.x);
        if (
          this.phase !== "ready" &&
          ankleWidth > 0.08 &&
          kneeWidth < ankleWidth * 0.72
        ) {
          feedback = this.emitFeedback(nowMs, "Try to keep your knees aligned with your feet.");
          if (feedback) severity = "caution";
        } else if (this.phase === "descending" && torsoAngle < 55) {
          feedback = this.emitFeedback(nowMs, "Your back appears to be rounding.");
          if (feedback) severity = "caution";
        }

        const isAtBottom = kneeAngle <= 112 || midHip.y >= midKnee.y - 0.055;

        if (this.phase === "ready") {
          if (kneeAngle < 148 || midHip.y > midKnee.y - 0.14) {
            this.phase = isAtBottom ? "bottom" : "descending";
            this.bottomReached = isAtBottom;
            this.extremeAngleInAttempt = kneeAngle;
            this.phaseEnteredAt = nowMs;
          }
        } else if (this.phase === "descending") {
          this.extremeAngleInAttempt = Math.min(this.extremeAngleInAttempt, kneeAngle);
          if (isAtBottom) {
            this.phase = "bottom";
            this.bottomReached = true;
          } else if (kneeAngle > 155) {
            if (this.extremeAngleInAttempt < 142) {
              feedback = this.emitFeedback(nowMs, "Your repetition was not fully completed.", 2000);
              if (feedback) severity = "caution";
            }
            this.phase = "ready";
          }
        } else if (this.phase === "bottom") {
          this.extremeAngleInAttempt = Math.min(this.extremeAngleInAttempt, kneeAngle);
          if (kneeAngle >= 154) {
            if (this.bottomReached) repCompleted = true;
            this.phase = "ready";
            this.bottomReached = false;
          } else if (kneeAngle > 122 && !isAtBottom) {
            this.phase = "ascending";
          }
        } else if (this.phase === "ascending") {
          if (kneeAngle >= 154) {
            if (this.bottomReached) {
              const repDuration = nowMs - this.phaseEnteredAt;
              if (repDuration < 480) {
                feedback = this.emitFeedback(nowMs, "Try to keep your movements controlled.");
                if (feedback) severity = "caution";
              }
              repCompleted = true;
            }
            this.phase = "ready";
            this.bottomReached = false;
          }
        }
        break;
      }

      case "push-ups": {
        const useLeft = (le.visibility ?? 0) >= (re.visibility ?? 0);
        const s = useLeft ? ls : rs;
        const e = useLeft ? le : re;
        const w = useLeft ? lw : rw;
        const h = useLeft ? lh : rh;
        const a = useLeft ? la : ra;

        const rawElbow = calculateAngle(s, e, w);
        const elbowAngle = this.smooth(this.smoothedAngle, rawElbow);
        this.smoothedAngle = elbowAngle;
        const plankLine = calculateAngle(s, h, a);

        primaryAngle = elbowAngle;
        angleLabel = "Elbow";

        if (plankLine < 148) {
          feedback = this.emitFeedback(nowMs, "Your back appears to be rounding.");
          if (feedback) severity = "caution";
        }

        if (this.phase === "ready") {
          if (elbowAngle < 142 && Math.abs(s.y - h.y) < 0.30) {
            this.phase = elbowAngle <= 104 ? "bottom" : "descending";
            this.bottomReached = elbowAngle <= 104;
            this.extremeAngleInAttempt = elbowAngle;
            this.phaseEnteredAt = nowMs;
          }
        } else if (this.phase === "descending") {
          this.extremeAngleInAttempt = Math.min(this.extremeAngleInAttempt, elbowAngle);
          if (elbowAngle <= 104) {
            this.phase = "bottom";
            this.bottomReached = true;
          } else if (elbowAngle > 152) {
            if (this.extremeAngleInAttempt < 138) {
              feedback = this.emitFeedback(nowMs, "Your repetition was not fully completed.", 2000);
              if (feedback) severity = "caution";
            }
            this.phase = "ready";
          }
        } else if (this.phase === "bottom") {
          if (elbowAngle >= 150) {
            if (this.bottomReached) repCompleted = true;
            this.phase = "ready";
            this.bottomReached = false;
          } else if (elbowAngle > 116) {
            this.phase = "ascending";
          }
        } else if (this.phase === "ascending") {
          if (elbowAngle >= 150) {
            if (this.bottomReached) {
              if (nowMs - this.phaseEnteredAt < 450) {
                feedback = this.emitFeedback(nowMs, "Try to keep your movements controlled.");
                if (feedback) severity = "caution";
              }
              repCompleted = true;
            }
            this.phase = "ready";
            this.bottomReached = false;
          }
        }
        break;
      }

      case "lunges": {
        const leftKnee = calculateAngle(lh, lk, la);
        const rightKnee = calculateAngle(rh, rk, ra);
        const activeKnee =
          this.bodyPartFocus === "Right Leg"
            ? rightKnee
            : this.bodyPartFocus === "Left Leg"
              ? leftKnee
              : Math.min(leftKnee, rightKnee);
        const kneeAngle = this.smooth(this.smoothedAngle, activeKnee);
        this.smoothedAngle = kneeAngle;

        primaryAngle = kneeAngle;
        angleLabel =
          this.bodyPartFocus === "Right Leg"
            ? "Right Knee"
            : this.bodyPartFocus === "Left Leg"
              ? "Left Knee"
              : "Front Knee";

        if (this.phase === "ready") {
          if (kneeAngle < 145) {
            this.phase = kneeAngle <= 112 ? "bottom" : "descending";
            this.bottomReached = kneeAngle <= 112;
            this.extremeAngleInAttempt = kneeAngle;
            this.phaseEnteredAt = nowMs;
          }
        } else if (this.phase === "descending") {
          this.extremeAngleInAttempt = Math.min(this.extremeAngleInAttempt, kneeAngle);
          if (kneeAngle <= 112) {
            this.phase = "bottom";
            this.bottomReached = true;
          } else if (kneeAngle > 155) {
            if (this.extremeAngleInAttempt < 140) {
              feedback = this.emitFeedback(nowMs, "Your repetition was not fully completed.", 2000);
              if (feedback) severity = "caution";
            }
            this.phase = "ready";
          }
        } else if (this.phase === "bottom") {
          if (leftKnee >= 154 && rightKnee >= 154) {
            if (this.bottomReached) repCompleted = true;
            this.phase = "ready";
            this.bottomReached = false;
          } else if (kneeAngle > 124) {
            this.phase = "ascending";
          }
        } else if (this.phase === "ascending") {
          if (leftKnee >= 154 && rightKnee >= 154) {
            if (this.bottomReached) {
              repCompleted = true;
            }
            this.phase = "ready";
            this.bottomReached = false;
          }
        }
        break;
      }

      case "jumping-jacks": {
        const shoulderWidth = Math.max(0.08, Math.abs(ls.x - rs.x));
        const ankleWidth = Math.abs(la.x - ra.x);
        const spreadRatio = ankleWidth / shoulderWidth;
        const wristsRaised = lw.y < ls.y - 0.04 && rw.y < rs.y - 0.04;
        const wristsLowered = lw.y > lh.y - 0.06 && rw.y > rh.y - 0.06;

        const armSpreadAngle = this.smooth(
          this.smoothedAngle,
          calculateAngle(lh, ls, lw)
        );
        this.smoothedAngle = armSpreadAngle;
        primaryAngle = armSpreadAngle;
        angleLabel = "Shoulder";

        if (this.phase === "ready") {
          if (wristsRaised && spreadRatio > 1.35) {
            this.phase = "bottom"; // peak open position
            this.bottomReached = true;
          } else if (armSpreadAngle > 95 && spreadRatio <= 1.2) {
            feedback = this.emitFeedback(nowMs, "Move into a comfortable range of motion.");
            if (feedback) severity = "info";
          }
        } else if (this.phase === "bottom") {
          if (wristsLowered && spreadRatio < 1.28) {
            if (this.bottomReached) {
              repCompleted = true;
            }
            this.phase = "ready";
            this.bottomReached = false;
          }
        }
        break;
      }

      case "planks": {
        const bodyLine = this.smooth(
          this.smoothedAngle,
          calculateAngle(midShoulder, midHip, midAnkle)
        );
        this.smoothedAngle = bodyLine;
        primaryAngle = bodyLine;
        angleLabel = "Alignment";

        const isHorizontal = Math.abs(midShoulder.y - midHip.y) < 0.25 && Math.abs(midHip.y - midAnkle.y) < 0.25;
        const goodAlignment = bodyLine >= 152 && bodyLine <= 195;

        if (isHorizontal && goodAlignment) {
          this.phase = "hold_active";
          holdDelta = dtSec;
        } else {
          this.phase = "hold_paused";
          if (isHorizontal && bodyLine < 152) {
            feedback = this.emitFeedback(nowMs, "Your back appears to be rounding.");
            if (feedback) severity = "caution";
          } else if (!isHorizontal) {
            feedback = this.emitFeedback(nowMs, "Set into a steady horizontal plank to begin timing.");
            if (feedback) severity = "info";
          }
        }
        break;
      }

      case "sit-ups": {
        const useLeft = (lh.visibility ?? 0) >= (rh.visibility ?? 0);
        const s = useLeft ? ls : rs;
        const h = useLeft ? lh : rh;
        const k = useLeft ? lk : rk;

        const rawTorso = calculateAngle(s, h, k);
        const torsoAngle = this.smooth(this.smoothedAngle, rawTorso);
        this.smoothedAngle = torsoAngle;
        primaryAngle = torsoAngle;
        angleLabel = "Hip";

        if (this.phase === "ready") {
          if (torsoAngle < 108) {
            this.phase = "ascending";
            this.bottomReached = false;
            this.extremeAngleInAttempt = torsoAngle;
          }
        } else if (this.phase === "ascending") {
          this.extremeAngleInAttempt = Math.min(this.extremeAngleInAttempt, torsoAngle);
          if (torsoAngle <= 76) {
            this.phase = "bottom"; // peak crunch
            this.bottomReached = true;
          } else if (torsoAngle > 118) {
            if (this.extremeAngleInAttempt < 98) {
              feedback = this.emitFeedback(nowMs, "Your repetition was not fully completed.", 2800);
              if (feedback) severity = "caution";
            }
            this.phase = "ready";
          }
        } else if (this.phase === "bottom") {
          if (torsoAngle > 115) {
            if (this.bottomReached) {
              repCompleted = true;
            }
            this.phase = "ready";
            this.bottomReached = false;
          }
        }
        break;
      }

      case "mountain-climbers": {
        const leftDrive = calculateAngle(ls, lh, lk);
        const rightDrive = calculateAngle(rs, rh, rk);
        const minDrive = this.smooth(this.smoothedAngle, Math.min(leftDrive, rightDrive));
        this.smoothedAngle = minDrive;
        primaryAngle = minDrive;
        angleLabel = "Hip Drive";

        const isPlank = Math.abs(midShoulder.y - midHip.y) < 0.28;
        if (!isPlank) {
          this.phase = "hold_paused";
          break;
        }

        const leftUp = leftDrive < 102;
        const rightUp = rightDrive < 102;

        if (leftUp && this.activeClimberSide !== "left") {
          this.activeClimberSide = "left";
          this.phase = "bottom";
          repCompleted = true;
        } else if (rightUp && this.activeClimberSide !== "right") {
          this.activeClimberSide = "right";
          this.phase = "bottom";
          repCompleted = true;
        } else if (!leftUp && !rightUp) {
          this.phase = "ready";
        }
        break;
      }

      case "box-step-ups": {
        const leftKnee = calculateAngle(lh, lk, la);
        const rightKnee = calculateAngle(rh, rk, ra);
        const minKnee = this.smooth(this.smoothedAngle, Math.min(leftKnee, rightKnee));
        this.smoothedAngle = minKnee;
        primaryAngle = minKnee;
        angleLabel = "Lead Knee";

        if (this.baselineStandingHipY === null && leftKnee > 160 && rightKnee > 160) {
          this.baselineStandingHipY = midHip.y;
        }
        const baselineY = this.baselineStandingHipY ?? 0.55;

        if (this.phase === "ready") {
          if (minKnee < 122) {
            this.phase = "ascending";
            this.bottomReached = false;
          }
        } else if (this.phase === "ascending") {
          // Top of box: both knees extended and hip elevated above floor baseline
          if (leftKnee > 154 && rightKnee > 154 && midHip.y < baselineY - 0.04) {
            this.phase = "bottom";
            this.bottomReached = true;
          } else if (leftKnee > 162 && rightKnee > 162 && midHip.y >= baselineY - 0.02) {
            this.phase = "ready";
          }
        } else if (this.phase === "bottom") {
          if (midHip.y >= baselineY - 0.02 && leftKnee > 154 && rightKnee > 154) {
            if (this.bottomReached) {
              repCompleted = true;
            }
            this.phase = "ready";
            this.bottomReached = false;
          }
        }
        break;
      }

      case "burpees": {
        const torsoHorizontal = Math.abs(midShoulder.y - midHip.y) < 0.22 && midHip.y > 0.45;
        const standingTall =
          midShoulder.y < midHip.y - 0.16 &&
          calculateAngle(lh, lk, la) > 152 &&
          calculateAngle(rh, rk, ra) > 152;
        const kneeAngle = this.smooth(
          this.smoothedAngle,
          (calculateAngle(lh, lk, la) + calculateAngle(rh, rk, ra)) / 2
        );
        this.smoothedAngle = kneeAngle;
        primaryAngle = kneeAngle;
        angleLabel = "Knee";

        if (this.phase === "ready") {
          if (!standingTall && midHip.y > 0.48) {
            this.phase = "descending";
            this.burpeePlankReached = false;
            this.phaseEnteredAt = nowMs;
          }
        } else if (this.phase === "descending") {
          if (torsoHorizontal) {
            this.phase = "bottom";
            this.burpeePlankReached = true;
          } else if (standingTall && nowMs - this.phaseEnteredAt > 400) {
            feedback = this.emitFeedback(nowMs, "Your repetition was not fully completed.", 3000);
            if (feedback) severity = "caution";
            this.phase = "ready";
          }
        } else if (this.phase === "bottom") {
          if (!torsoHorizontal) {
            this.phase = "ascending";
          }
        } else if (this.phase === "ascending") {
          if (standingTall) {
            if (this.burpeePlankReached) {
              repCompleted = true;
            }
            this.phase = "ready";
            this.burpeePlankReached = false;
          }
        }
        break;
      }
    }

    return {
      frameQuality: "clear",
      frameMessage: "Full body tracked clearly",
      phase: this.phase,
      repCompletedThisFrame: repCompleted,
      holdDeltaSec: holdDelta,
      primaryAngleDeg: primaryAngle,
      primaryAngleLabel: angleLabel,
      feedbackMessage: feedback,
      feedbackSeverity: severity,
      detectedLandmarksCount: visibleTotal,
    };
  }
}
