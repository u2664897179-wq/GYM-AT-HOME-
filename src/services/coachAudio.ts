import type { AudioMode, ExperienceLevel } from "../types/fitness";

class CoachAudioService {
  private audioCtx: AudioContext | null = null;
  private lastSpokenAt = 0;
  private lastFeedbackSpokenAt = 0;

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.audioCtx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        this.audioCtx = new Ctx();
      }
    }
    if (this.audioCtx && this.audioCtx.state === "suspended") {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  private playTone(freq: number, durationMs: number, type: OscillatorType = "sine", gainPeak = 0.14) {
    const ctx = this.ensureAudioContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);

    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(gainPeak, ctx.currentTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000 + 0.02);
  }

  playRepChime(mode: AudioMode) {
    if (mode === "muted") return;
    this.playTone(740, 90, "triangle", 0.14);
    setTimeout(() => this.playTone(987, 110, "triangle", 0.12), 55);
  }

  playCountdownPip(mode: AudioMode) {
    if (mode === "muted") return;
    this.playTone(520, 80, "sine", 0.12);
  }

  playGoHorn(mode: AudioMode) {
    if (mode === "muted") return;
    this.playTone(880, 240, "triangle", 0.18);
  }

  playRestChime(mode: AudioMode) {
    if (mode === "muted") return;
    this.playTone(587, 140, "sine", 0.14);
    setTimeout(() => this.playTone(440, 200, "sine", 0.12), 110);
  }

  playWorkoutComplete(mode: AudioMode) {
    if (mode === "muted") return;
    this.playTone(523.25, 130, "triangle", 0.16);
    setTimeout(() => this.playTone(659.25, 130, "triangle", 0.16), 110);
    setTimeout(() => this.playTone(783.99, 260, "triangle", 0.18), 220);
  }

  speak(text: string, mode: AudioMode, priority: "high" | "normal" = "normal") {
    if (mode !== "voice_and_sfx") return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    const now = Date.now();
    if (priority === "normal" && now - this.lastSpokenAt < 1200) return;

    try {
      if (priority === "high") {
        window.speechSynthesis.cancel();
      }
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.04;
      utterance.pitch = 1.0;
      utterance.volume = 0.92;
      this.lastSpokenAt = now;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Speech synthesis not supported or blocked
    }
  }

  announceRep(count: number, target: number, mode: AudioMode, level: ExperienceLevel) {
    this.playRepChime(mode);
    if (mode !== "voice_and_sfx") return;

    if (target > 0 && count === Math.ceil(target / 2) && target >= 6) {
      this.speak(`${count}. Halfway there, steady pace.`, mode, "normal");
      return;
    }
    if (target > 0 && count === target) {
      const finishPhrase =
        level === "beginner"
          ? `${count}! Target reached, nice work.`
          : `${count}. Set complete!`;
      this.speak(finishPhrase, mode, "high");
      return;
    }
    this.speak(String(count), mode, "normal");
  }

  speakTechniqueCue(cue: string, mode: AudioMode, level: ExperienceLevel) {
    if (mode !== "voice_and_sfx") return;
    const now = Date.now();
    if (now - this.lastFeedbackSpokenAt < 5000) return;
    this.lastFeedbackSpokenAt = now;

    const prefix = level === "beginner" ? "Form check: " : "";
    this.speak(`${prefix}${cue}`, mode, "normal");
  }

  stopSpeech() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }
}

export const coachAudio = new CoachAudioService();
