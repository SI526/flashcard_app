import { supabase } from "@/lib/supabase";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

// "30 Active Hoppers": how many people are studying flashcards right now.
//
// While someone is actively studying (see useStudyTimer), their app checks in
// with Supabase (set_studying) about every 10 seconds; pausing, going idle or
// leaving Study checks them out. The Leaderboard asks for the number of users
// who checked in during the last 30 seconds (active_hoppers). Supabase only
// ever returns the number, never who, and each account counts once.

// How often the Leaderboard asks for a fresh count while it's on screen.
const REFRESH_MS = 15_000;
// Check-ins closer together than this are skipped (each flip would send one).
// A bit under the study timer's 10-second tick, so every tick checks in.
const CHECK_IN_MS = 8_000;

let studying = false;
let lastCheckIn = 0;
// Each check-in waits for the one before it, so they reach Supabase in order.
// Otherwise a quick "stop" then "start" (leaving one study page and opening
// another) could arrive the other way round and leave the user uncounted.
let queue: Promise<unknown> = Promise.resolve();

function send(isStudying: boolean) {
  queue = queue.then(async () => {
    const { error } = await supabase.rpc("set_studying", { is_studying: isStudying });
    // Studying keeps going if this fails; the count is just off for a moment.
    if (error) console.warn("Couldn't update Active Hoppers:", error.message);
  });
}

// For the study page: true while actively studying, false when paused, idle
// or leaving. Safe to call often; it only sends what's needed.
export function setStudying(isStudying: boolean) {
  if (isStudying) {
    if (studying && Date.now() - lastCheckIn < CHECK_IN_MS) return;
    lastCheckIn = Date.now();
  } else if (!studying) {
    return; // already checked out
  }
  studying = isStudying;
  send(isStudying);
}

// The count, refreshed when the screen opens and every 15 seconds while it's
// on screen. Starts at 0 until the first answer.
export function useActiveHoppers() {
  const [count, setCount] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      const load = () => {
        supabase.rpc("active_hoppers").then(({ data, error }) => {
          if (!cancelled && !error) setCount(data ?? 0);
        });
      };
      load();
      const interval = setInterval(load, REFRESH_MS);
      return () => {
        cancelled = true;
        clearInterval(interval);
      };
    }, []),
  );

  return count;
}
