import { supabase } from "@/lib/supabase";
import { useAuth } from "@/store/auth";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

export type LeaderboardEntry = {
  userId: string;
  name: string; // "" if they haven't set a name
  minutes: number;
  // 1 = most minutes. People with the same minutes share a rank (1, 2, 2, 4).
  rank: number;
};

export const LEADERBOARD_LOAD_ERROR = "We couldn’t load the leaderboard. Please try again.";

// This week, Sunday to Saturday (like the streak's Weekly activity), on this
// device's calendar.
//   start: "2026-11-15" (sent to Supabase)
//   label: "Nov 15–21", or "Nov 29–Dec 5" across months
export function thisWeek(today = new Date()) {
  const sunday = new Date(today);
  sunday.setDate(today.getDate() - today.getDay()); // getDay: Sunday is 0
  const saturday = new Date(sunday);
  saturday.setDate(sunday.getDate() + 6);
  const pad = (n: number) => String(n).padStart(2, "0");
  const month = (date: Date) => date.toLocaleDateString("en-US", { month: "short" });
  const end =
    month(saturday) === month(sunday)
      ? saturday.getDate()
      : `${month(saturday)} ${saturday.getDate()}`;
  return {
    start: `${sunday.getFullYear()}-${pad(sunday.getMonth() + 1)}-${pad(sunday.getDate())}`,
    label: `${month(sunday)} ${sunday.getDate()}–${end}`,
  };
}

// This week's study minutes for everyone, most first. Reloads each time the
// screen is opened, so new minutes show up.
export function useLeaderboard() {
  const { userId } = useAuth();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase.rpc("weekly_leaderboard", {
        week_start: thisWeek().start,
      });
      if (cancelled) return;
      if (error) {
        setFailed(true);
      } else {
        // Rows come back most minutes first, so a tie keeps the rank of the first in it.
        const rows = data as { user_id: string; name: string; minutes: number }[];
        setEntries(
          rows.map((row) => ({
            userId: row.user_id,
            name: row.name,
            minutes: row.minutes,
            rank: rows.findIndex((other) => other.minutes === row.minutes) + 1,
          })),
        );
        setFailed(false);
      }
      setIsLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useFocusEffect(load);

  // Your row, or undefined if you have no minutes this week.
  const me = entries.find((entry) => entry.userId === userId);

  return {
    entries,
    me,
    myMinutes: me?.minutes ?? 0,
    // ("Active Hoppers" is live, from useActiveHoppers.)
    isLoading,
    failed,
  };
}
