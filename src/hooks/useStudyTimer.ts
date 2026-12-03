import { setStudying } from "@/hooks/useActiveHoppers";
import { supabase } from "@/lib/supabase";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";

// How often the timer checks, and how long without touching a card before
// the time stops counting (so leaving the phone on a card doesn't add minutes).
const TICK_MS = 10_000;
const IDLE_MS = 2 * 60_000;

// Today's date on this device, as "YYYY-MM-DD".
function localToday() {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// Studying right now: the app is open, nothing has paused it, and a card was
// touched in the last 2 minutes.
function isActive(paused: boolean, lastActivity: number) {
  return AppState.currentState === "active" && !paused && Date.now() - lastActivity < IDLE_MS;
}

// Counts study minutes for the Leaderboard while the study page is open.
// Time only counts while the app is open, nothing has paused it (a popup or a
// break), and a card was touched in the last 2 minutes. Every full minute is
// saved to Supabase. Call the returned markActivity() on each flip, swipe or tap.
// The same "actively studying" also counts you in "Active Hoppers" (useActiveHoppers).
export function useStudyTimer(paused: boolean) {
  const lastActivity = useRef(0);
  const countedMs = useRef(0);
  const pausedRef = useRef(paused);
  // The interval below reads the latest `paused` through this ref. A pause or
  // resume also updates Active Hoppers right away instead of at the next tick.
  useEffect(() => {
    pausedRef.current = paused;
    setStudying(isActive(paused, lastActivity.current));
  }, [paused]);

  useEffect(() => {
    // Opening the study page counts as activity.
    lastActivity.current = Date.now();
    const check = () => isActive(pausedRef.current, lastActivity.current);
    setStudying(check());
    // Leaving or coming back to the app updates Active Hoppers right away.
    const appState = AppState.addEventListener("change", () => setStudying(check()));
    const interval = setInterval(() => {
      const active = check();
      setStudying(active); // checks in every tick, and catches going idle
      if (!active) return;
      countedMs.current += TICK_MS;
      if (countedMs.current >= 60_000) {
        countedMs.current -= 60_000;
        // Studying keeps going even if saving a minute fails.
        supabase
          .rpc("add_study_minute", { study_day: localToday() })
          .then(({ error }) => {
            if (error) console.warn("Couldn't save a study minute:", error.message);
          });
      }
    }, TICK_MS);
    return () => {
      clearInterval(interval);
      appState.remove();
      setStudying(false); // left the study page
    };
  }, []);

  return function markActivity() {
    lastActivity.current = Date.now();
    setStudying(isActive(pausedRef.current, lastActivity.current)); // back from idle counts right away
  };
}
