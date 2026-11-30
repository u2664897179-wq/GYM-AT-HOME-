import { useEffect, useState } from "react";
import type { BodyPartFocus, ExerciseId } from "../types/fitness";

interface Point {
  x: number;
  y: number;
}

interface PoseKeyframes {
  head: Point;
  neck: Point;
  shoulderL: Point;
  shoulderR: Point;
  elbowL: Point;
  elbowR: Point;
  wristL: Point;
  wristR: Point;
  hip: Point;
  kneeL: Point;
  kneeR: Point;
  ankleL: Point;
  ankleR: Point;
  box?: { x: number; y: number; w: number; h: number };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpPoint(a: Point, b: Point, t: number): Point {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

function interpolatePose(a: PoseKeyframes, b: PoseKeyframes, t: number): PoseKeyframes {
  return {
    head: lerpPoint(a.head, b.head, t),
    neck: lerpPoint(a.neck, b.neck, t),
    shoulderL: lerpPoint(a.shoulderL, b.shoulderL, t),
    shoulderR: lerpPoint(a.shoulderR, b.shoulderR, t),
    elbowL: lerpPoint(a.elbowL, b.elbowL, t),
    elbowR: lerpPoint(a.elbowR, b.elbowR, t),
    wristL: lerpPoint(a.wristL, b.wristL, t),
    wristR: lerpPoint(a.wristR, b.wristR, t),
    hip: lerpPoint(a.hip, b.hip, t),
    kneeL: lerpPoint(a.kneeL, b.kneeL, t),
    kneeR: lerpPoint(a.kneeR, b.kneeR, t),
    ankleL: lerpPoint(a.ankleL, b.ankleL, t),
    ankleR: lerpPoint(a.ankleR, b.ankleR, t),
    box: a.box ?? b.box,
  };
}

function getKeyframes(id: ExerciseId): { start: PoseKeyframes; mid: PoseKeyframes; end?: PoseKeyframes } {
  switch (id) {
    case "air-squats":
      return {
        start: {
          head: { x: 110, y: 34 },
          neck: { x: 110, y: 48 },
          shoulderL: { x: 96, y: 52 },
          shoulderR: { x: 124, y: 52 },
          elbowL: { x: 88, y: 74 },
          elbowR: { x: 132, y: 74 },
          wristL: { x: 86, y: 92 },
          wristR: { x: 134, y: 92 },
          hip: { x: 110, y: 96 },
          kneeL: { x: 98, y: 130 },
          kneeR: { x: 122, y: 130 },
          ankleL: { x: 96, y: 164 },
          ankleR: { x: 124, y: 164 },
        },
        mid: {
          head: { x: 112, y: 66 },
          neck: { x: 110, y: 80 },
          shoulderL: { x: 96, y: 84 },
          shoulderR: { x: 124, y: 84 },
          elbowL: { x: 92, y: 76 },
          elbowR: { x: 136, y: 76 },
          wristL: { x: 98, y: 66 },
          wristR: { x: 146, y: 66 },
          hip: { x: 100, y: 128 },
          kneeL: { x: 92, y: 128 },
          kneeR: { x: 132, y: 128 },
          ankleL: { x: 96, y: 164 },
          ankleR: { x: 124, y: 164 },
        },
      };

    case "bodyweight-squats":
      return {
        start: {
          head: { x: 104, y: 34 },
          neck: { x: 104, y: 48 },
          shoulderL: { x: 100, y: 52 },
          shoulderR: { x: 110, y: 52 },
          elbowL: { x: 118, y: 58 },
          elbowR: { x: 124, y: 58 },
          wristL: { x: 138, y: 58 },
          wristR: { x: 144, y: 58 },
          hip: { x: 102, y: 96 },
          kneeL: { x: 106, y: 130 },
          kneeR: { x: 108, y: 130 },
          ankleL: { x: 102, y: 164 },
          ankleR: { x: 106, y: 164 },
        },
        mid: {
          head: { x: 106, y: 72 },
          neck: { x: 100, y: 86 },
          shoulderL: { x: 96, y: 90 },
          shoulderR: { x: 106, y: 90 },
          elbowL: { x: 122, y: 84 },
          elbowR: { x: 128, y: 84 },
          wristL: { x: 146, y: 80 },
          wristR: { x: 152, y: 80 },
          hip: { x: 80, y: 128 },
          kneeL: { x: 120, y: 126 },
          kneeR: { x: 124, y: 126 },
          ankleL: { x: 102, y: 164 },
          ankleR: { x: 106, y: 164 },
        },
      };

    case "push-ups":
      return {
        start: {
          head: { x: 164, y: 94 },
          neck: { x: 152, y: 102 },
          shoulderL: { x: 148, y: 106 },
          shoulderR: { x: 150, y: 106 },
          elbowL: { x: 148, y: 134 },
          elbowR: { x: 150, y: 134 },
          wristL: { x: 148, y: 162 },
          wristR: { x: 150, y: 162 },
          hip: { x: 98, y: 126 },
          kneeL: { x: 68, y: 144 },
          kneeR: { x: 68, y: 144 },
          ankleL: { x: 40, y: 162 },
          ankleR: { x: 40, y: 162 },
        },
        mid: {
          head: { x: 166, y: 128 },
          neck: { x: 152, y: 136 },
          shoulderL: { x: 148, y: 140 },
          shoulderR: { x: 150, y: 140 },
          elbowL: { x: 134, y: 148 },
          elbowR: { x: 136, y: 148 },
          wristL: { x: 148, y: 162 },
          wristR: { x: 150, y: 162 },
          hip: { x: 96, y: 148 },
          kneeL: { x: 68, y: 155 },
          kneeR: { x: 68, y: 155 },
          ankleL: { x: 40, y: 162 },
          ankleR: { x: 40, y: 162 },
        },
      };

    case "lunges":
      return {
        start: {
          head: { x: 110, y: 34 },
          neck: { x: 110, y: 48 },
          shoulderL: { x: 106, y: 52 },
          shoulderR: { x: 114, y: 52 },
          elbowL: { x: 102, y: 76 },
          elbowR: { x: 118, y: 76 },
          wristL: { x: 104, y: 94 },
          wristR: { x: 116, y: 94 },
          hip: { x: 110, y: 96 },
          kneeL: { x: 108, y: 130 },
          kneeR: { x: 112, y: 130 },
          ankleL: { x: 106, y: 164 },
          ankleR: { x: 114, y: 164 },
        },
        mid: {
          head: { x: 108, y: 58 },
          neck: { x: 108, y: 72 },
          shoulderL: { x: 104, y: 76 },
          shoulderR: { x: 112, y: 76 },
          elbowL: { x: 100, y: 98 },
          elbowR: { x: 116, y: 98 },
          wristL: { x: 104, y: 112 },
          wristR: { x: 114, y: 112 },
          hip: { x: 106, y: 120 },
          kneeL: { x: 142, y: 124 },
          kneeR: { x: 78, y: 154 },
          ankleL: { x: 144, y: 164 },
          ankleR: { x: 56, y: 162 },
        },
      };

    case "jumping-jacks":
      return {
        start: {
          head: { x: 110, y: 36 },
          neck: { x: 110, y: 50 },
          shoulderL: { x: 96, y: 54 },
          shoulderR: { x: 124, y: 54 },
          elbowL: { x: 90, y: 76 },
          elbowR: { x: 130, y: 76 },
          wristL: { x: 88, y: 98 },
          wristR: { x: 132, y: 98 },
          hip: { x: 110, y: 98 },
          kneeL: { x: 104, y: 132 },
          kneeR: { x: 116, y: 132 },
          ankleL: { x: 104, y: 164 },
          ankleR: { x: 116, y: 164 },
        },
        mid: {
          head: { x: 110, y: 28 },
          neck: { x: 110, y: 42 },
          shoulderL: { x: 96, y: 46 },
          shoulderR: { x: 124, y: 46 },
          elbowL: { x: 78, y: 30 },
          elbowR: { x: 142, y: 30 },
          wristL: { x: 98, y: 14 },
          wristR: { x: 122, y: 14 },
          hip: { x: 110, y: 90 },
          kneeL: { x: 92, y: 126 },
          kneeR: { x: 128, y: 126 },
          ankleL: { x: 80, y: 160 },
          ankleR: { x: 140, y: 160 },
        },
      };

    case "planks":
      return {
        start: {
          head: { x: 166, y: 118 },
          neck: { x: 152, y: 124 },
          shoulderL: { x: 146, y: 126 },
          shoulderR: { x: 148, y: 126 },
          elbowL: { x: 146, y: 160 },
          elbowR: { x: 148, y: 160 },
          wristL: { x: 168, y: 162 },
          wristR: { x: 170, y: 162 },
          hip: { x: 98, y: 134 },
          kneeL: { x: 68, y: 148 },
          kneeR: { x: 68, y: 148 },
          ankleL: { x: 38, y: 162 },
          ankleR: { x: 38, y: 162 },
        },
        mid: {
          head: { x: 166, y: 116 },
          neck: { x: 152, y: 122 },
          shoulderL: { x: 146, y: 124 },
          shoulderR: { x: 148, y: 124 },
          elbowL: { x: 146, y: 160 },
          elbowR: { x: 148, y: 160 },
          wristL: { x: 168, y: 162 },
          wristR: { x: 170, y: 162 },
          hip: { x: 98, y: 131 },
          kneeL: { x: 68, y: 146 },
          kneeR: { x: 68, y: 146 },
          ankleL: { x: 38, y: 162 },
          ankleR: { x: 38, y: 162 },
        },
      };

    case "sit-ups":
      return {
        start: {
          head: { x: 42, y: 146 },
          neck: { x: 56, y: 152 },
          shoulderL: { x: 62, y: 154 },
          shoulderR: { x: 64, y: 154 },
          elbowL: { x: 52, y: 138 },
          elbowR: { x: 56, y: 138 },
          wristL: { x: 46, y: 142 },
          wristR: { x: 48, y: 142 },
          hip: { x: 108, y: 160 },
          kneeL: { x: 142, y: 126 },
          kneeR: { x: 144, y: 126 },
          ankleL: { x: 166, y: 162 },
          ankleR: { x: 168, y: 162 },
        },
        mid: {
          head: { x: 122, y: 94 },
          neck: { x: 116, y: 110 },
          shoulderL: { x: 114, y: 114 },
          shoulderR: { x: 116, y: 114 },
          elbowL: { x: 132, y: 112 },
          elbowR: { x: 134, y: 112 },
          wristL: { x: 142, y: 120 },
          wristR: { x: 144, y: 120 },
          hip: { x: 108, y: 160 },
          kneeL: { x: 142, y: 126 },
          kneeR: { x: 144, y: 126 },
          ankleL: { x: 166, y: 162 },
          ankleR: { x: 168, y: 162 },
        },
      };

    case "mountain-climbers":
      return {
        start: {
          head: { x: 164, y: 102 },
          neck: { x: 152, y: 108 },
          shoulderL: { x: 148, y: 112 },
          shoulderR: { x: 150, y: 112 },
          elbowL: { x: 148, y: 138 },
          elbowR: { x: 150, y: 138 },
          wristL: { x: 148, y: 162 },
          wristR: { x: 150, y: 162 },
          hip: { x: 98, y: 128 },
          kneeL: { x: 122, y: 138 },
          kneeR: { x: 68, y: 146 },
          ankleL: { x: 112, y: 160 },
          ankleR: { x: 40, y: 162 },
        },
        mid: {
          head: { x: 164, y: 102 },
          neck: { x: 152, y: 108 },
          shoulderL: { x: 148, y: 112 },
          shoulderR: { x: 150, y: 112 },
          elbowL: { x: 148, y: 138 },
          elbowR: { x: 150, y: 138 },
          wristL: { x: 148, y: 162 },
          wristR: { x: 150, y: 162 },
          hip: { x: 98, y: 128 },
          kneeL: { x: 68, y: 146 },
          kneeR: { x: 124, y: 138 },
          ankleL: { x: 40, y: 162 },
          ankleR: { x: 114, y: 160 },
        },
      };

    case "box-step-ups":
      return {
        start: {
          head: { x: 76, y: 46 },
          neck: { x: 76, y: 60 },
          shoulderL: { x: 72, y: 64 },
          shoulderR: { x: 80, y: 64 },
          elbowL: { x: 68, y: 86 },
          elbowR: { x: 84, y: 86 },
          wristL: { x: 72, y: 104 },
          wristR: { x: 88, y: 104 },
          hip: { x: 76, y: 104 },
          kneeL: { x: 102, y: 114 },
          kneeR: { x: 76, y: 134 },
          ankleL: { x: 124, y: 126 },
          ankleR: { x: 76, y: 164 },
          box: { x: 114, y: 126, w: 54, h: 38 },
        },
        mid: {
          head: { x: 134, y: 16 },
          neck: { x: 134, y: 30 },
          shoulderL: { x: 130, y: 34 },
          shoulderR: { x: 138, y: 34 },
          elbowL: { x: 126, y: 56 },
          elbowR: { x: 142, y: 56 },
          wristL: { x: 128, y: 72 },
          wristR: { x: 140, y: 72 },
          hip: { x: 134, y: 74 },
          kneeL: { x: 134, y: 100 },
          kneeR: { x: 130, y: 102 },
          ankleL: { x: 134, y: 126 },
          ankleR: { x: 128, y: 126 },
          box: { x: 114, y: 126, w: 54, h: 38 },
        },
      };

    case "burpees":
      return {
        start: {
          head: { x: 110, y: 26 },
          neck: { x: 110, y: 40 },
          shoulderL: { x: 104, y: 44 },
          shoulderR: { x: 116, y: 44 },
          elbowL: { x: 98, y: 28 },
          elbowR: { x: 122, y: 28 },
          wristL: { x: 100, y: 12 },
          wristR: { x: 120, y: 12 },
          hip: { x: 110, y: 88 },
          kneeL: { x: 106, y: 124 },
          kneeR: { x: 114, y: 124 },
          ankleL: { x: 104, y: 160 },
          ankleR: { x: 116, y: 160 },
        },
        mid: {
          head: { x: 166, y: 112 },
          neck: { x: 152, y: 118 },
          shoulderL: { x: 148, y: 120 },
          shoulderR: { x: 150, y: 120 },
          elbowL: { x: 148, y: 142 },
          elbowR: { x: 150, y: 142 },
          wristL: { x: 148, y: 162 },
          wristR: { x: 150, y: 162 },
          hip: { x: 96, y: 134 },
          kneeL: { x: 66, y: 148 },
          kneeR: { x: 66, y: 148 },
          ankleL: { x: 38, y: 162 },
          ankleR: { x: 38, y: 162 },
        },
      };
  }
}

interface ExerciseDemoSvgProps {
  exerciseId: ExerciseId;
  animate?: boolean;
  highlightFocus?: BodyPartFocus | "All";
  className?: string;
}

function getFocusedIndices(focus?: BodyPartFocus | "All"): {
  segments: Set<number>;
  joints: Set<number>;
} {
  switch (focus) {
    case "Right Leg":
      return { segments: new Set([9, 10]), joints: new Set([6, 8, 10]) };
    case "Left Leg":
      return { segments: new Set([7, 8]), joints: new Set([6, 7, 9]) };
    case "Hips":
    case "Glutes":
      return { segments: new Set([7, 9]), joints: new Set([6, 7, 8]) };
    case "Shoulders":
      return { segments: new Set([1, 3, 5]), joints: new Set([0, 1]) };
    case "Chest":
      return { segments: new Set([1, 2]), joints: new Set([0, 1]) };
    case "Arms":
      return { segments: new Set([3, 4, 5, 6]), joints: new Set([0, 1, 2, 3, 4, 5]) };
    case "Core":
      return { segments: new Set([2]), joints: new Set([0, 1, 6]) };
    default:
      return { segments: new Set(), joints: new Set() };
  }
}

export function ExerciseDemoSvg({
  exerciseId,
  animate = true,
  highlightFocus = "All",
  className = "w-full h-44",
}: ExerciseDemoSvgProps) {
  const [phaseT, setPhaseT] = useState(0);

  useEffect(() => {
    if (!animate) return;
    let rafId = 0;
    const startMs = performance.now();
    const period = exerciseId === "planks" ? 2600 : exerciseId === "burpees" ? 2400 : 1900;

    const tick = (now: number) => {
      const elapsed = (now - startMs) % period;
      const norm = elapsed / period;
      // Smooth triangle wave with slight pause at peak
      const smooth = 0.5 - 0.5 * Math.cos(norm * Math.PI * 2);
      setPhaseT(smooth);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [animate, exerciseId]);

  const { start, mid } = getKeyframes(exerciseId);
  const p = interpolatePose(start, mid, phaseT);

  const segments: Array<[Point, Point]> = [
    [p.head, p.neck],
    [p.shoulderL, p.shoulderR],
    [p.neck, p.hip],
    [p.shoulderL, p.elbowL],
    [p.elbowL, p.wristL],
    [p.shoulderR, p.elbowR],
    [p.elbowR, p.wristR],
    [p.hip, p.kneeL],
    [p.kneeL, p.ankleL],
    [p.hip, p.kneeR],
    [p.kneeR, p.ankleR],
  ];

  const joints = [
    p.shoulderL,
    p.shoulderR,
    p.elbowL,
    p.elbowR,
    p.wristL,
    p.wristR,
    p.hip,
    p.kneeL,
    p.kneeR,
    p.ankleL,
    p.ankleR,
  ];

  const hasFilterFocus = highlightFocus !== "All";
  const focused = getFocusedIndices(highlightFocus);

  return (
    <svg
      viewBox="0 0 220 180"
      className={className}
      role="img"
      aria-label={`${exerciseId} movement demonstration`}
    >
      {/* Subtle training floor grid */}
      <line x1="16" y1="165" x2="204" y2="165" stroke="rgba(255,255,255,0.14)" strokeWidth="1.5" />
      <line x1="16" y1="125" x2="204" y2="125" stroke="rgba(255,255,255,0.04)" strokeDasharray="3 4" strokeWidth="1" />
      <line x1="16" y1="85" x2="204" y2="85" stroke="rgba(255,255,255,0.04)" strokeDasharray="3 4" strokeWidth="1" />

      {/* Optional plyo box for box step-ups */}
      {p.box && (
        <rect
          x={p.box.x}
          y={p.box.y}
          width={p.box.w}
          height={p.box.h}
          rx="3"
          fill="rgba(249, 115, 22, 0.14)"
          stroke="rgba(249, 115, 22, 0.55)"
          strokeWidth="1.5"
        />
      )}

      {/* Skeleton limbs */}
      {segments.map(([a, b], idx) => {
        const isFocusedSeg = focused.segments.has(idx);
        const strokeColor = hasFilterFocus
          ? isFocusedSeg
            ? "#F97316"
            : "rgba(255, 255, 255, 0.22)"
          : idx < 3
            ? "#F4F4F6"
            : "#F97316";
        const width = hasFilterFocus && isFocusedSeg ? 5 : idx === 2 ? 4 : 3.2;

        return (
          <line
            key={idx}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke={strokeColor}
            strokeWidth={width}
            strokeLinecap="round"
          />
        );
      })}

      {/* Head */}
      <circle
        cx={p.head.x}
        cy={p.head.y}
        r="9"
        fill="#12141A"
        stroke={hasFilterFocus ? "rgba(244,244,246,0.35)" : "#F4F4F6"}
        strokeWidth="2.5"
      />

      {/* Joint landmarks */}
      {joints.map((j, idx) => {
        const isFocusedJoint = focused.joints.has(idx);
        return (
          <g key={idx}>
            {hasFilterFocus && isFocusedJoint && (
              <circle
                cx={j.x}
                cy={j.y}
                r="7.5"
                fill="rgba(249, 115, 22, 0.22)"
              />
            )}
            <circle
              cx={j.x}
              cy={j.y}
              r={hasFilterFocus && isFocusedJoint ? 4.2 : 3.2}
              fill="#0A0B0E"
              stroke={
                hasFilterFocus
                  ? isFocusedJoint
                    ? "#EF4444"
                    : "rgba(255, 255, 255, 0.25)"
                  : idx === 6
                    ? "#EF4444"
                    : "#FB923C"
              }
              strokeWidth="2"
            />
          </g>
        );
      })}
    </svg>
  );
}
