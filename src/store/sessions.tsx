import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/store/auth";

// Study sessions saved partway through, backed by the `study_sessions` table, so
// "Start studying" resumes where the user left off, on any device, even after logging out.

export type SavedSession = {
  remaining: string[]; // card ids still to study, in order; the first is the current card
  cardIds: string[]; // every card in the deck when this was saved
  known: string[]; // card ids marked "Know" so far
  learning: string[]; // card ids marked "Still learning" so far
  milestones: number[]; // "10 cards done!" celebrations already shown (10, 20…)
};

type SessionRow = {
  deck_id: string;
  remaining: string[];
  card_ids: string[];
  known?: string[] | null;
  learning?: string[] | null;
  milestones?: number[] | null;
};

// Rows saved before the known/learning columns existed have neither (or the
// columns' empty default). Back then a card left the session only once it was
// known, so every card no longer remaining counts as known. (For a newer row with
// nothing marked yet, that's also an empty list, so the result is the same.)
function fromRow(row: SessionRow): SavedSession {
  const known = row.known ?? [];
  const learning = row.learning ?? [];
  const legacy = known.length === 0 && learning.length === 0;
  return {
    remaining: row.remaining,
    cardIds: row.card_ids,
    known: legacy ? row.card_ids.filter((cardId) => !row.remaining.includes(cardId)) : known,
    learning,
    milestones: row.milestones ?? [],
  };
}

type SessionStore = {
  isLoading: boolean; // true while the user's saved sessions are loading from Supabase
  getSavedSession: (deckId: string) => SavedSession | undefined;
  saveSession: (deckId: string, session: SavedSession) => void;
  clearSession: (deckId: string) => Promise<void>;
};

const SessionContext = createContext<SessionStore | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const { userId } = useAuth();
  // Saved sessions by deck id, and whose they are (so a new login never sees the last user's).
  const [saved, setSaved] = useState<{ userId: string; sessions: Record<string, SavedSession> } | null>(
    null,
  );
  const sessions = saved && saved.userId === userId ? saved.sessions : {};
  // Still loading = someone is logged in, but their sessions haven't arrived yet.
  const isLoading = userId !== null && saved?.userId !== userId;

  // Load the logged-in user's saved sessions whenever the user changes, so the
  // study screen can resume right away without waiting.
  useEffect(() => {
    if (userId === null) return;
    supabase
      .from("study_sessions")
      // "*" so this still loads before the known/learning columns are added.
      .select("*")
      .then(({ data, error }) => {
        // If loading fails, decks just start from the beginning (and loading still
        // finishes, so the study screen doesn't wait forever).
        const loaded: Record<string, SavedSession> = {};
        for (const row of error ? [] : (data as SessionRow[])) {
          loaded[row.deck_id] = fromRow(row);
        }
        setSaved({ userId, sessions: loaded });
      });
  }, [userId]);

  function getSavedSession(deckId: string) {
    return sessions[deckId];
  }

  // Saves on screen right away, then to Supabase. Studying keeps going if saving
  // fails; the session just won't be there next time.
  function saveSession(deckId: string, session: SavedSession) {
    if (userId === null) return;
    setSaved((previous) => ({
      userId,
      sessions: {
        ...(previous && previous.userId === userId ? previous.sessions : {}),
        [deckId]: session,
      },
    }));
    supabase
      .from("study_sessions")
      .upsert(
        {
          user_id: userId,
          deck_id: deckId,
          remaining: session.remaining,
          card_ids: session.cardIds,
          known: session.known,
          learning: session.learning,
          milestones: session.milestones,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,deck_id" },
      )
      .then(
        () => {},
        () => {},
      );
  }

  // Forgets a deck's saved session (finished, starting over, or Reset progress).
  // It's gone on screen right away; the promise rejects if Supabase still has it.
  async function clearSession(deckId: string) {
    if (userId === null) return;
    setSaved((previous) => {
      const rest = { ...(previous && previous.userId === userId ? previous.sessions : {}) };
      delete rest[deckId];
      return { userId, sessions: rest };
    });
    const { error } = await supabase.from("study_sessions").delete().eq("deck_id", deckId);
    if (error) throw new Error(error.message);
  }

  return (
    <SessionContext.Provider value={{ isLoading, getSavedSession, saveSession, clearSession }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSessions() {
  const store = useContext(SessionContext);
  if (!store) throw new Error("useSessions must be used inside SessionProvider");
  return store;
}
