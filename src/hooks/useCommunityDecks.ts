import { supabase } from "@/lib/supabase";
import { useDecks } from "@/store/decks";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";

// Public decks from every user (including your own public ones), for the Community tab.
export type CommunityDeck = {
  id: string;
  ownerId: string;
  ownerName: string; // the owner's username, or "Hopper" if they haven't picked one
  title: string;
  description: string;
  createdAt: string; // ISO date, shown as month and year ("Nov 2026")
  cardCount: number;
};

export type CommunityCard = { id: string; term: string; answer: string };

export const COMMUNITY_LOAD_ERROR = "We couldn’t load the community library. Please try again.";
export const COPY_ERROR = "We couldn’t add this deck to your library. Please try again.";

// Looks up display names for a list of user ids (from `profiles`): the
// username, or "Hopper" if they haven't picked one. Full names are private and
// can't be read from other users' profiles.
async function loadNames(userIds: string[]) {
  const names = new Map<string, string>();
  if (userIds.length === 0) return names;
  const { data } = await supabase
    .from("profiles")
    .select("id, username")
    .in("id", userIds);
  for (const row of data ?? []) names.set(row.id, row.username || "Hopper");
  return names;
}

// "Nov 2026" from an ISO date.
export function monthYear(isoDate: string) {
  return new Date(isoDate).toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

// Loads public decks, most recently made public first. Reloads each time the
// Community tab is opened, so newly shared decks show up.
export function useCommunityDecks() {
  const [decks, setDecks] = useState<CommunityDeck[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("decks")
        .select("id, user_id, title, description, created_at, published_at, cards(count)")
        .eq("is_public", true)
        .order("published_at", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false });
      if (cancelled) return;
      if (error) {
        setFailed(true);
        setIsLoading(false);
        return;
      }
      const names = await loadNames([...new Set(data.map((row) => row.user_id as string))]);
      if (cancelled) return;
      setDecks(
        data.map((row) => ({
          id: row.id,
          ownerId: row.user_id,
          ownerName: names.get(row.user_id) ?? "",
          title: row.title,
          description: row.description,
          createdAt: row.created_at,
          cardCount: row.cards[0]?.count ?? 0,
        })),
      );
      setFailed(false);
      setIsLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useFocusEffect(load);

  // "Try again" after a failed load: shows the spinner and asks Supabase again.
  const retry = useCallback(() => {
    setFailed(false);
    setIsLoading(true);
    load();
  }, [load]);

  return { decks, isLoading, failed, retry };
}

// Loads one public deck and its cards, for the read-only preview.
export function useCommunityDeck(deckId: string) {
  const [deck, setDeck] = useState<(CommunityDeck & { cards: CommunityCard[] }) | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const load = useCallback(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("decks")
        .select("id, user_id, title, description, created_at, cards(id, term, answer, position)")
        .eq("id", deckId)
        .eq("is_public", true)
        .order("position", { referencedTable: "cards" })
        .maybeSingle();
      if (cancelled) return;
      if (error || !data) {
        setDeck(null);
        setIsLoading(false);
        return;
      }
      const names = await loadNames([data.user_id]);
      if (cancelled) return;
      setDeck({
        id: data.id,
        ownerId: data.user_id,
        ownerName: names.get(data.user_id) ?? "",
        title: data.title,
        description: data.description,
        createdAt: data.created_at,
        cardCount: data.cards.length,
        cards: data.cards.map((card: CommunityCard) => ({
          id: card.id,
          term: card.term,
          answer: card.answer,
        })),
      });
      setIsLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [deckId]);

  useFocusEffect(load);

  return { deck, isLoading };
}

// For a deck copied from Community: the username of whoever made the original
// set, or "Hopper" if they haven't picked one or the set is no longer public.
// Empty while it loads.
export function useDeckCreator(communityDeckId: string | null) {
  const [found, setFound] = useState<{ deckId: string; name: string } | null>(null);

  useEffect(() => {
    if (communityDeckId === null) return;
    let cancelled = false;
    supabase
      .from("decks")
      .select("user_id")
      .eq("id", communityDeckId)
      .maybeSingle()
      .then(async ({ data }) => {
        const ownerId = data?.user_id as string | undefined;
        const name = ownerId ? (await loadNames([ownerId])).get(ownerId) : undefined;
        if (!cancelled) setFound({ deckId: communityDeckId, name: name ?? "Hopper" });
      });
    return () => {
      cancelled = true;
    };
  }, [communityDeckId]);

  return found && found.deckId === communityDeckId ? found.name : "";
}

export const SET_UNAVAILABLE = "This flashcard set is no longer available.";

// Thrown when every card of the set is already in the chosen deck; its message
// ("These cards are already in Biology") is shown in the "Add to…" popup.
export class AlreadyInDeckError extends Error {}

type SetCard = { term: string; answer: string };

// Two cards count as the same if their term and definition match, ignoring
// upper/lower case and spaces at the ends.
const cardKey = (card: SetCard) =>
  `${card.term.trim().toLowerCase()}\n${card.answer.trim().toLowerCase()}`;

// Adds a public set to the user's library, either as a new deck or onto the end
// of one of their decks. Both return the text for the "Added to…" toast and throw
// an Error whose message is shown in the popup: SET_UNAVAILABLE if the set was
// deleted or made private, COPY_ERROR if saving failed, or AlreadyInDeckError.
// The copies are the user's own: later changes by the set's owner don't affect them.
export function useAddToLibrary() {
  const { decks, addDeck, addCards, getDeck } = useDecks();

  // The set's title, description and cards, read fresh so a removed set is caught.
  async function loadSet(deckId: string) {
    const { data, error } = await supabase
      .from("decks")
      .select("title, description, cards(term, answer, position)")
      .eq("id", deckId)
      .eq("is_public", true)
      .order("position", { referencedTable: "cards" })
      .maybeSingle();
    if (error) throw new Error(COPY_ERROR);
    if (!data) throw new Error(SET_UNAVAILABLE);
    return {
      title: data.title as string,
      description: data.description as string,
      cards: data.cards.map((card: SetCard) => ({ term: card.term, answer: card.answer })),
    };
  }

  // A new private deck with the set's title, description and cards. Only once:
  // if the user already has a deck copied from this set (and hasn't deleted it),
  // it says so instead of making a second copy.
  async function addAsNewDeck(deckId: string) {
    const earlierCopy = decks.find((deck) => deck.copiedFrom === deckId);
    if (earlierCopy) {
      throw new AlreadyInDeckError(
        `You already added this set as a new deck (${earlierCopy.title})`,
      );
    }
    const set = await loadSet(deckId);
    try {
      await addDeck(set.title, set.description, set.cards, [], false, deckId);
    } catch {
      throw new Error(COPY_ERROR);
    }
    return "Added to Library";
  }

  // The set's cards added to the end of one of the user's decks, skipping any
  // that deck already has.
  async function addToDeck(deckId: string, targetDeckId: string) {
    const set = await loadSet(deckId);
    const target = getDeck(targetDeckId);
    if (!target) throw new Error(COPY_ERROR);
    const existing = new Set(target.cards.map(cardKey));
    const newCards = set.cards.filter((card: SetCard) => !existing.has(cardKey(card)));
    if (newCards.length === 0) {
      throw new AlreadyInDeckError(`These cards are already in ${target.title}`);
    }
    try {
      await addCards(targetDeckId, newCards);
    } catch {
      throw new Error(COPY_ERROR);
    }
    return `Added to ${target.title}`;
  }

  return { addAsNewDeck, addToDeck };
}
