import { supabase } from "@/lib/supabase";
import { useAuth } from "@/store/auth";
import { useEffect, useEffectEvent, useRef, useState } from "react";

// The Feed, on the study screen: who else is studying right now, and high fives.
//
// Who's studying comes from Active Hoppers' check-ins (studying_now), through
// studying_hoppers(), which only returns ids and usernames. High fives are sent
// through send_high_five(), which only allows sending to someone studying now,
// once every 15 minutes per person. The recipient's app hears about each one
// right away through Supabase Realtime, and can only ever read its own.

export type StudyingHopper = { id: string; username: string };

// How often the list refreshes while The Feed is open, so people who start or
// stop studying come and go.
const REFRESH_MS = 5_000;

// The other users studying right now, while `open`. Starts empty; `loaded` is
// false until the first answer, so the empty message doesn't flash first.
export function useStudyingHoppers(open: boolean) {
  const [hoppers, setHoppers] = useState<StudyingHopper[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const load = () => {
      supabase.rpc("studying_hoppers").then(({ data, error }) => {
        if (cancelled) return;
        // If loading fails, keep showing the last list until the next try.
        if (!error) {
          setHoppers(
            (data ?? []).map((row: { user_id: string; username: string }) => ({
              id: row.user_id,
              username: row.username,
            })),
          );
        }
        setLoaded(true);
      });
    };
    load();
    const interval = setInterval(load, REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [open]);

  return { hoppers, loaded };
}

// What to tell the sender when a high five couldn't be sent.
export const HIGH_FIVE_ERRORS = {
  tooSoon: (username: string, minutes: number) =>
    `You can high five ${username} again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`,
  tooMany: "You’ve sent a lot of high fives. Try again in a minute.",
  notStudying: "They just stopped studying.",
  failed: "We couldn’t send your high five. Please try again.",
} as const;

// Sends a high five. Resolves with null when sent, or a message saying why not.
export async function sendHighFive(
  recipientId: string,
  username: string,
): Promise<string | null> {
  const { error } = await supabase.rpc("send_high_five", { recipient: recipientId });
  if (!error) return null;
  const tooSoon = error.message.match(/Too soon: (\d+)/);
  if (tooSoon) return HIGH_FIVE_ERRORS.tooSoon(username, Math.max(1, Number(tooSoon[1])));
  if (error.message.includes("Too many")) return HIGH_FIVE_ERRORS.tooMany;
  if (error.message.includes("Not studying")) return HIGH_FIVE_ERRORS.notStudying;
  return HIGH_FIVE_ERRORS.failed;
}

// How long a high five pop-up stays on screen.
const POPUP_MS = 3_000;
// After a pop-up, new high fives wait this long and then show together in one.
const GROUP_MS = 2 * 60_000;

export type HighFivePopupInfo = { id: number; senders: string[] };

// The high five pop-up to show on the study screen, or null. The first high
// five shows right away. Any that arrive in the next 2 minutes are collected
// and shown together in one pop-up when the 2 minutes are up ("[name] and 2
// others high fived!"), so studying isn't interrupted again and again.
export function useHighFivePopups() {
  const [popup, setPopup] = useState<HighFivePopupInfo | null>(null);
  const lastShownAt = useRef(0);
  const waiting = useRef<string[]>([]);
  const groupTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextId = useRef(0);

  function show(senders: string[]) {
    nextId.current += 1;
    lastShownAt.current = Date.now();
    setPopup({ id: nextId.current, senders });
  }

  useHighFives((sender) => {
    const sinceLast = Date.now() - lastShownAt.current;
    if (sinceLast >= GROUP_MS && groupTimer.current === null) {
      show([sender]);
      return;
    }
    if (!waiting.current.includes(sender)) waiting.current.push(sender);
    if (groupTimer.current !== null) return;
    groupTimer.current = setTimeout(() => {
      groupTimer.current = null;
      const senders = waiting.current;
      waiting.current = [];
      if (senders.length > 0) show(senders);
    }, GROUP_MS - sinceLast);
  });

  // Stop waiting when the study screen closes.
  useEffect(
    () => () => {
      if (groupTimer.current !== null) clearTimeout(groupTimer.current);
    },
    [],
  );

  // Hide each pop-up after 3 seconds.
  useEffect(() => {
    if (popup === null) return;
    const timeout = setTimeout(() => setPopup(null), POPUP_MS);
    return () => clearTimeout(timeout);
  }, [popup]);

  return popup;
}

// Calls `onReceive` with the sender's username each time someone sends the
// logged-in user a high five, while the screen using it is open.
export function useHighFives(onReceive: (senderUsername: string) => void) {
  const { userId } = useAuth();
  const receive = useEffectEvent(onReceive);

  useEffect(() => {
    if (userId === null) return;
    const channel = supabase
      .channel(`high-fives:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "high_fives",
          filter: `recipient_id=eq.${userId}`,
        },
        (payload) => {
          const sender = (payload.new as { sender_username?: string }).sender_username;
          receive(sender || "A Hopper");
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);
}
