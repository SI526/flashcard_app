import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/store/auth";

// Ids are strings now because the database creates them (UUIDs).
// `starred`: the user marked it as a key term (see "Study starred").
export type Card = { id: string; term: string; answer: string; starred: boolean };

// How far the user got studying a deck. Saved in Supabase, so it lasts after logging out.
export type DeckStatus = "not_started" | "in_progress" | "reviewed";

export type Deck = {
  id: string;
  userId: string;
  title: string;
  description: string;
  tags: string[]; // subject or topic tags, e.g. ["Biology"]; empty if none
  isPublic: boolean; // "Visible to": true = Everyone (shows on Community), false = Just me
  createdAt: string; // ISO date, shown as month and year ("Nov 2026") on the deck card
  copiedFrom: string | null; // the Community set this deck was copied from, if any
  status: DeckStatus;
  cards: Card[];
};

// What Create sends when saving: just the text. The database makes the ids.
type NewCard = { term: string; answer: string };

type DeckStore = {
  decks: Deck[];
  isLoading: boolean; // true while the user's decks are loading from Supabase
  addDeck: (
    title: string,
    description: string,
    cards: NewCard[],
    tags?: string[],
    isPublic?: boolean,
    copiedFrom?: string | null,
  ) => Promise<string>;
  getDeck: (id: string) => Deck | undefined;
  updateDeck: (
    deckId: string,
    changes: { title: string; description: string; tags?: string[] },
  ) => Promise<void>;
  updateStatus: (deckId: string, status: DeckStatus) => Promise<void>;
  updateVisibility: (deckId: string, isPublic: boolean) => Promise<void>;
  deleteDeck: (deckId: string) => Promise<void>;
  addCard: (deckId: string, card: NewCard) => Promise<string>;
  addCards: (deckId: string, cards: NewCard[]) => Promise<void>;
  updateCard: (
    deckId: string,
    cardId: string,
    changes: Partial<Omit<Card, "id">>,
  ) => Promise<void>;
  deleteCard: (deckId: string, cardId: string) => Promise<void>;
  setStarred: (deckId: string, cardId: string, starred: boolean) => Promise<void>;
};

const DeckContext = createContext<DeckStore | null>(null);

export function DeckProvider({ children }: { children: ReactNode }) {
  const { userId } = useAuth();
  const [decks, setDecks] = useState<Deck[]>([]);
  // Whose decks finished loading last. Still loading = someone is logged in but it's not them yet.
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const isLoading = userId !== null && loadedUserId !== userId;

  // Only show decks that belong to whoever is logged in. When logged out (userId is null)
  // this is empty, so nobody sees the last user's decks.
  const myDecks = decks.filter((deck) => deck.userId === userId);

  // Load the logged-in user's decks (with their cards) whenever the user changes.
  // Only decks where user_id is them: other people's public decks are readable too
  // now (for Community), and they don't belong in this user's Library.
  useEffect(() => {
    if (userId === null) return;

    supabase
      .from("decks")
      .select("id, user_id, title, description, tags, is_public, status, created_at, copied_from, cards(id, term, answer, starred, position)")
      .eq("user_id", userId)
      .order("created_at")
      .order("position", { referencedTable: "cards" })
      .then(({ data, error }) => {
        // If loading fails, the deck list just stays empty.
        if (!error) {
          // Rename the database's snake_case columns to the names the app uses.
          setDecks(
            data.map((row) => ({
              id: row.id,
              userId: row.user_id,
              title: row.title,
              description: row.description,
              tags: row.tags ?? [],
              isPublic: row.is_public ?? false,
              createdAt: row.created_at,
              copiedFrom: row.copied_from ?? null,
              status: row.status,
              cards: row.cards.map((card) => ({
                id: card.id,
                term: card.term,
                answer: card.answer,
                starred: card.starred,
              })),
            })),
          );
        }
        setLoadedUserId(userId);
      });
  }, [userId]);

  // Saves a new deck and its cards, then returns the new deck's id.
  // `tags` and `isPublic` are optional (Create New Deck's tags and "Visible to");
  // decks are private unless made public. A public deck also gets `published_at`,
  // which Community's "Recently Added" sorts by.
  // Throws an Error (with Supabase's message) if saving fails.
  async function addDeck(
    title: string,
    description: string,
    cards: NewCard[],
    tags: string[] = [],
    isPublic = false,
    copiedFrom: string | null = null, // the Community set, for "Add to… → New deck"
  ) {
    // 1. Save the deck. The database fills in its id and user_id.
    const { data: deck, error: deckError } = await supabase
      .from("decks")
      .insert({
        title,
        description,
        tags,
        is_public: isPublic,
        published_at: isPublic ? new Date().toISOString() : null,
        copied_from: copiedFrom,
      })
      .select("id, user_id")
      .single();
    if (deckError) throw new Error(deckError.message);

    // 2. Save the cards, linked to the new deck, in order.
    const { data: savedCards, error: cardsError } = await supabase
      .from("cards")
      .insert(
        cards.map((card, index) => ({
          deck_id: deck.id,
          term: card.term,
          answer: card.answer,
          position: index,
        })),
      )
      .select("id, term, answer, starred");
    if (cardsError) {
      // Don't leave a deck with no cards behind.
      await supabase.from("decks").delete().eq("id", deck.id);
      throw new Error(cardsError.message);
    }

    // 3. Add it to the list on screen too, so Preview can show it right away.
    setDecks((previousDecks) => [
      ...previousDecks,
      {
        id: deck.id,
        userId: deck.user_id,
        title,
        description,
        tags,
        isPublic,
        createdAt: new Date().toISOString(), // just made (the database's time is a moment later)
        copiedFrom,
        status: "not_started", // the database's default for a new deck
        cards: savedCards,
      },
    ]);
    return deck.id;
  }

  function getDeck(id: string) {
    return myDecks.find((deck) => deck.id === id);
  }

  // Applies a change to one deck's cards in the list on screen.
  function changeCards(deckId: string, change: (cards: Card[]) => Card[]) {
    setDecks((previousDecks) =>
      previousDecks.map((deck) =>
        deck.id === deckId ? { ...deck, cards: change(deck.cards) } : deck,
      ),
    );
  }

  // Saves a deck's new title and description in Supabase first, then updates the screen.
  // Throws an Error if saving fails.
  // Saves a deck's study status in Supabase first, then updates the screen.
  // Throws an Error if saving fails.
  async function updateStatus(deckId: string, status: DeckStatus) {
    const { error } = await supabase.from("decks").update({ status }).eq("id", deckId);
    if (error) throw new Error(error.message);
    setDecks((previousDecks) =>
      previousDecks.map((deck) => (deck.id === deckId ? { ...deck, status } : deck)),
    );
  }

  // Edit deck's title, description and (optionally) tags.
  async function updateDeck(
    deckId: string,
    changes: { title: string; description: string; tags?: string[] },
  ) {
    const { error } = await supabase.from("decks").update(changes).eq("id", deckId);
    if (error) throw new Error(error.message);
    setDecks((previousDecks) =>
      previousDecks.map((deck) => (deck.id === deckId ? { ...deck, ...changes } : deck)),
    );
  }

  // "Visible to" from Set info: Everyone (shows on Community) or Just me. Saves in
  // Supabase first, then updates the screen; throws if saving fails. Making it
  // public sets `published_at` to now, so it shows under Community's "Recently Added".
  async function updateVisibility(deckId: string, isPublic: boolean) {
    const { error } = await supabase
      .from("decks")
      .update(
        isPublic
          ? { is_public: true, published_at: new Date().toISOString() }
          : { is_public: false },
      )
      .eq("id", deckId);
    if (error) throw new Error(error.message);
    setDecks((previousDecks) =>
      previousDecks.map((deck) => (deck.id === deckId ? { ...deck, isPublic } : deck)),
    );
  }

  // Deletes a deck in Supabase first; its cards and saved study session go with it
  // (on delete cascade). If that fails, the deck stays and this throws.
  async function deleteDeck(deckId: string) {
    const { data, error } = await supabase.from("decks").delete().eq("id", deckId).select("id");
    if (error) throw new Error(error.message);
    // Nothing deleted (e.g. not allowed): treat it as a failure, not a success.
    if (data.length === 0) throw new Error("The deck wasn’t deleted.");
    setDecks((previousDecks) => previousDecks.filter((deck) => deck.id !== deckId));
  }

  // Saves a new card at the end of the deck, then returns its id.
  // Throws an Error if saving fails.
  async function addCard(deckId: string, card: NewCard) {
    // Find the deck's last position. Counting cards could repeat one after a delete.
    const { data: lastCard, error: lastCardError } = await supabase
      .from("cards")
      .select("position")
      .eq("deck_id", deckId)
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (lastCardError) throw new Error(lastCardError.message);

    const { data: savedCard, error } = await supabase
      .from("cards")
      .insert({
        deck_id: deckId,
        term: card.term,
        answer: card.answer,
        position: lastCard ? lastCard.position + 1 : 0,
      })
      .select("id, term, answer, starred")
      .single();
    if (error) throw new Error(error.message);

    changeCards(deckId, (cards) => [...cards, savedCard]);
    return savedCard.id;
  }

  // Adds several cards to the end of a deck in one save (e.g. a Community set
  // added to an existing deck). Throws an Error if saving fails.
  async function addCards(deckId: string, newCards: NewCard[]) {
    if (newCards.length === 0) return;
    const { data: lastCard, error: lastCardError } = await supabase
      .from("cards")
      .select("position")
      .eq("deck_id", deckId)
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (lastCardError) throw new Error(lastCardError.message);
    const start = lastCard ? lastCard.position + 1 : 0;

    const { data: savedCards, error } = await supabase
      .from("cards")
      .insert(
        newCards.map((card, index) => ({
          deck_id: deckId,
          term: card.term,
          answer: card.answer,
          position: start + index,
        })),
      )
      .select("id, term, answer, starred");
    if (error) throw new Error(error.message);

    changeCards(deckId, (cards) => [...cards, ...savedCards]);
  }

  // Saves the change in Supabase first, then updates the screen.
  // Throws an Error if saving fails, so Study can show "We couldn't save your changes."
  async function updateCard(deckId: string, cardId: string, changes: Partial<Omit<Card, "id">>) {
    const { error } = await supabase.from("cards").update(changes).eq("id", cardId);
    if (error) throw new Error(error.message);
    changeCards(deckId, (cards) =>
      cards.map((card) => (card.id === cardId ? { ...card, ...changes } : card)),
    );
  }

  // Deletes the card in Supabase first; if that fails, the card stays in the deck.
  async function deleteCard(deckId: string, cardId: string) {
    const { error } = await supabase.from("cards").delete().eq("id", cardId);
    if (error) throw new Error(error.message);
    changeCards(deckId, (cards) => cards.filter((card) => card.id !== cardId));
  }

  // Stars and unstars a card. The screen updates right away so the star feels
  // instant; if saving fails, it goes back to how it was and this throws, so the
  // screen can show "We couldn't save your change."
  async function setStarred(deckId: string, cardId: string, starred: boolean) {
    const mark = (value: boolean) =>
      changeCards(deckId, (cards) =>
        cards.map((card) => (card.id === cardId ? { ...card, starred: value } : card)),
      );
    mark(starred);
    const { error } = await supabase.from("cards").update({ starred }).eq("id", cardId);
    if (error) {
      mark(!starred);
      throw new Error(error.message);
    }
  }

  return (
    <DeckContext.Provider
      value={{
        decks: myDecks,
        isLoading,
        addDeck,
        getDeck,
        updateDeck,
        updateStatus,
        updateVisibility,
        deleteDeck,
        addCard,
        addCards,
        updateCard,
        deleteCard,
        setStarred,
      }}
    >
      {children}
    </DeckContext.Provider>
  );
}

export function useDecks() {
  const store = useContext(DeckContext);
  if (!store) throw new Error("useDecks must be used inside DeckProvider");
  return store;
}