import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error("GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

const SAFETY_COACH_RULES = `
You are a friendly, clear, certified-style CrossFit Motion Coach assistant.
Core safety & communication rules:
1. Keep language warm, encouraging, concise, and easy to act on.
2. Adapt technical depth and scaling suggestions to the athlete's experience level (beginner, intermediate, or advanced).
3. NEVER encourage exercising through pain, dizziness, sharp discomfort, or extreme exhaustion. Always prioritize safe pacing, controlled movement, hydration, and rest breaks when needed.
4. NEVER claim to measure physical forces, diagnose medical conditions/injuries, or guarantee injury prevention.
5. Format output in plain, readable paragraphs or short bullet points without markdown clutter.
`.trim();

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/api/coach/explain", async (req, res) => {
    try {
      const { exerciseName, difficulty, instructions, techniqueGuidance, experienceLevel, question } = req.body ?? {};
      if (!exerciseName) {
        res.status(400).json({ error: "Missing exerciseName." });
        return;
      }

      const ai = getGeminiClient();
      const prompt = [
        `Athlete experience level: ${experienceLevel || "beginner"}.`,
        `Exercise: ${exerciseName} (Rating: ${difficulty || "General"}).`,
        `Standard steps: ${Array.isArray(instructions) ? instructions.join(" ") : ""}`,
        `Key cues: ${Array.isArray(techniqueGuidance) ? techniqueGuidance.join(" ") : ""}`,
        question
          ? `Athlete's specific question: "${String(question).slice(0, 400)}"`
          : "Provide a concise, friendly 3-part coaching briefing: (1) what this movement builds and how to pace it for their level, (2) the single most important form focus, and (3) a helpful scaling or break reminder.",
      ].join("\n");

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          systemInstruction: SAFETY_COACH_RULES,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      res.json({ reply: response.text ?? "Stay controlled, breathe steadily, and take breaks whenever you need." });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to contact AI coach.";
      const status = message.includes("GEMINI_API_KEY") ? 503 : 500;
      res.status(status).json({ error: message });
    }
  });

  app.post("/api/coach/review", async (req, res) => {
    try {
      const {
        workoutTitle,
        format,
        durationSec,
        completedReps,
        targetReps,
        exercises,
        feedbackCounts,
        experienceLevel,
        completed,
      } = req.body ?? {};

      const ai = getGeminiClient();
      const exerciseLines = Array.isArray(exercises)
        ? exercises
            .map(
              (ex: { name: string; completedReps: number; targetReps: number; trackingMode?: string }) =>
                `- ${ex.name}: ${ex.completedReps}/${ex.targetReps} ${ex.trackingMode === "hold" ? "seconds" : "reps"}`
            )
            .join("\n")
        : "No exercise breakdown provided.";

      const feedbackSummary =
        feedbackCounts && typeof feedbackCounts === "object" && Object.keys(feedbackCounts).length > 0
          ? Object.entries(feedbackCounts)
              .map(([cue, count]) => `- "${cue}" (${count}x)`)
              .join("\n")
          : "No major technique flags triggered.";

      const prompt = `
Athlete level: ${experienceLevel || "beginner"}
Workout: ${workoutTitle || "CrossFit Session"} (${format || "Custom"})
Status: ${completed ? "Completed" : "Finished early / Paced stop"}
Duration: ${Math.round(Number(durationSec || 0))} seconds
Total completed: ${completedReps || 0} of ${targetReps || 0} planned reps/seconds
Exercise breakdown:
${exerciseLines}
Technique cues noted by camera tracker:
${feedbackSummary}

Write a clear, encouraging post-workout coaching review (around 90-130 words) covering:
1. Recognition of their effort and what the numbers show.
2. One constructive, level-appropriate technique focus based on their cues.
3. Encouragement to hydrate, catch their breath, and rest appropriately.
`.trim();

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          systemInstruction: SAFETY_COACH_RULES,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      res.json({ summary: response.text ?? "Great effort today. Hydrate, rest, and let your muscles recover." });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to generate workout debrief.";
      const status = message.includes("GEMINI_API_KEY") ? 503 : 500;
      res.status(status).json({ error: message });
    }
  });

  app.post("/api/coach/ask", async (req, res) => {
    try {
      const { question, experienceLevel, activeExerciseName } = req.body ?? {};
      if (!question || typeof question !== "string") {
        res.status(400).json({ error: "Please enter a question for your coach." });
        return;
      }

      const ai = getGeminiClient();
      const prompt = [
        `Athlete experience level: ${experienceLevel || "beginner"}.`,
        activeExerciseName ? `Current exercise context: ${activeExerciseName}.` : "",
        `Athlete question: "${question.slice(0, 500)}"`,
        "Respond in 2-4 friendly, practical sentences.",
      ]
        .filter(Boolean)
        .join("\n");

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          systemInstruction: SAFETY_COACH_RULES,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      res.json({ reply: response.text ?? "Focus on steady breathing and a comfortable range of motion." });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to reach AI coach.";
      const status = message.includes("GEMINI_API_KEY") ? 503 : 500;
      res.status(status).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`CrossFit Motion Coach server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Server failed to start:", err);
  process.exit(1);
});
