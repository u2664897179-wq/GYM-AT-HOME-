import type { AppView } from "../types/fitness";

interface TopNavProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  isWorkoutRunning: boolean;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: "workout", label: "Workout" },
  { id: "library", label: "Exercise Library" },
  { id: "generator", label: "Workout Generator" },
  { id: "progress", label: "Progress" },
  { id: "settings", label: "Settings" },
];

export function TopNav({ activeView, onNavigate, isWorkoutRunning }: TopNavProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0A0B0E]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-8 px-4 py-3 sm:px-6">
        {/* Zone 1: Single text wordmark */}
        <button
          type="button"
          onClick={() => onNavigate("workout")}
          className="font-display text-2xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 hover:text-orange-400 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 rounded-sm"
        >
          CROSSFIT MOTION
        </button>

        {/* Zone 2: Clean single-line text nav links */}
        <nav
          aria-label="Main navigation"
          className="hidden md:flex items-center gap-6 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 rounded-sm ${
                  isActive
                    ? "text-white"
                    : "text-zinc-400 hover:text-zinc-100"
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[1px] h-0.5 bg-orange-500"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => onNavigate("workout")}
            className="px-4 py-2 text-xs font-semibold tracking-wide text-white bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-400 hover:to-red-500 rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
          >
            {isWorkoutRunning ? "Return to Session" : "Start Workout"}
          </button>
        </div>
      </div>

      {/* Compact mobile navigation row */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center gap-4 overflow-x-auto border-t border-white/5 px-4 py-2"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`text-xs font-medium whitespace-nowrap shrink-0 py-1 px-1 transition-colors ${
                isActive
                  ? "text-orange-400 border-b-2 border-orange-500"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
