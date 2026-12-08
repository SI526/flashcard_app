import PopupBackdrop from "@/components/PopupBackdrop";
import BreakTimeDialog from "@/components/BreakTimeDialog";
import CardEditor from "@/components/CardEditor";
import { GREEN_800, ORANGE, ORANGE_100 } from "@/constants/theme";
import CelebrationToast from "@/components/CelebrationToast";
import Flashcard, {
  CARD_BORDER,
  CARD_RADIUS,
  type FlashcardHandle,
  MISSING_TERM_TEXT,
} from "@/components/Flashcard";
import { CancelIcon, CheckIcon, GearIcon, ShuffleIcon, UndoIcon } from "@/components/Icons";
import PageBackground from "@/components/PageBackground";
import HighFivePopup from "@/components/HighFivePopup";
import StudySettings from "@/components/StudySettings";
import { FeedBar, FeedPanel } from "@/components/TheFeed";
import { useBreakReminders } from "@/hooks/useBreakReminders";
import { useCardOrientation } from "@/hooks/useCardOrientation";
import { useCommunityDeck } from "@/hooks/useCommunityDecks";
import { useHighFivePopups } from "@/hooks/useFeed";
import { useStudyTimer } from "@/hooks/useStudyTimer";
import { STAR_ERROR, useStarToggle } from "@/hooks/useStarToggle";
import { type Card, type Deck, useDecks } from "@/store/decks";
import { type SavedSession, useSessions } from "@/store/sessions";
import { useStreaks } from "@/store/streaks";
import { router, useLocalSearchParams } from "expo-router";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import {
  type ComponentProps,
  type ComponentType,
  createElement,
  type ReactNode,
  type Ref,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  type ColorValue,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

// The session tracks cards by id and reads their content from the saved deck,
// so edits made while studying show up everywhere, even after an Undo.
// What Undo restores: the remaining card ids in order, whether the current card
// is flipped, and which cards were marked "Know" or "Still learning".
// `flipped` is relative to Card Orientation: false shows the side chosen to appear
// first (term or definition), true shows the other side.
// Each card is marked once per session (X or check) and then leaves `remaining`;
// the session is complete when no cards remain.
type Snapshot = { remaining: string[]; flipped: boolean; learning: string[]; known: string[] };
// `seen` drives progress ("4/10 viewed"): every card that has appeared this session.
// A card counts the moment it appears, flipped or not. It isn't part of the Undo
// snapshot, so Undo, shuffling and flipping never take a card back off.
type Session = Snapshot & { history: Snapshot[]; seen: string[] };

// Adds the card now on screen (the first remaining card) to `seen`.
function see(seen: string[], remaining: string[]): string[] {
  const current = remaining[0];
  return current === undefined || seen.includes(current) ? seen : [...seen, current];
}

// Colors for "Still learning" and "Know".
const LEARNING_COLOR = "#832523";
const KNOWN_COLOR = "#256533";

const SAVE_ERROR = "We couldn’t save your changes. Please try again.";

// A celebration every 10 cards marked, shown for 3 seconds.
const MILESTONE_EVERY = 10;
const MILESTONE_MS = 3000;

// `known` and `learning` are cards already marked before this screen opened
// (a resumed session, or Back to last question).
function startSession(
  cardIds: string[],
  known: string[] = [],
  learning: string[] = [],
): Session {
  return { remaining: cardIds, flipped: false, learning, known, history: [], seen: see([], cardIds) };
}

// Records a practice choice or shuffle. The next card always starts on the side
// chosen in Card Orientation.
function choose(
  session: Session,
  remaining: string[],
  marks: { learning?: string[]; known?: string[] } = {},
): Session {
  const { history, seen, ...snapshot } = session;
  return {
    remaining,
    flipped: false,
    learning: marks.learning ?? session.learning,
    known: marks.known ?? session.known,
    history: [...history, snapshot],
    seen: see(seen, remaining),
  };
}

// "X" / swipe left: the current card counts once as "Still learning" and leaves
// the session. The Complete page's "Keep Reviewing" studies these cards again.
function markLearning(session: Session): Session {
  const [current, ...rest] = session.remaining;
  return choose(session, rest, { learning: [...session.learning, current] });
}

// "Check" / swipe right: the current card counts once as "Know" and leaves the session.
function markKnown(session: Session): Session {
  const [current, ...rest] = session.remaining;
  return choose(session, rest, { known: [...session.known, current] });
}

// Card ids passed between screens as one comma-separated route param.
function parseIds(param: string | undefined): string[] {
  return param ? param.split(",").filter(Boolean) : [];
}

// "Shuffle cards": put the remaining cards in a random order for this session
// only (the saved deck is never touched). Each card is moved whole, so terms
// stay with their definitions. With two or more cards the order always changes,
// so the button never seems to do nothing.
function shuffle(session: Session): Session {
  const cards = session.remaining;
  if (cards.length < 2) return session;
  let shuffled: string[];
  do {
    shuffled = [...cards];
    // Fisher–Yates
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
  } while (shuffled.every((card, i) => card === cards[i]));
  return choose(session, shuffled);
}

// A deleted card is gone for good, so it's also dropped from every Undo
// snapshot. The next card appears on its first side.
function removeCard(session: Session, cardId: string): Session {
  const without = (snapshot: Snapshot) => ({
    ...snapshot,
    remaining: snapshot.remaining.filter((id) => id !== cardId),
    learning: snapshot.learning.filter((id) => id !== cardId),
    known: snapshot.known.filter((id) => id !== cardId),
  });
  const { history, seen, ...snapshot } = session;
  const next = without(snapshot);
  return {
    ...next,
    flipped: false,
    history: history.map(without),
    seen: see(
      seen.filter((id) => id !== cardId),
      next.remaining,
    ),
  };
}

// Picks up a saved session. Remaining cards keep their saved order (minus any
// deleted since), then any cards added to the deck since. Cards already marked
// stay marked, so progress and both counts pick up where they were.
// Without a saved session: every card, in deck order.
function resumeSession(cardIds: string[], saved: SavedSession | undefined): Session {
  if (!saved) return startSession(cardIds);
  const inDeck = (ids: string[]) => ids.filter((cardId) => cardIds.includes(cardId));
  const addedSince = cardIds.filter((cardId) => !saved.cardIds.includes(cardId));
  return startSession(
    [...inDeck(saved.remaining), ...addedSince],
    inDeck(saved.known),
    inDeck(saved.learning),
  );
}

function undo(session: Session): Session {
  const previous = session.history[session.history.length - 1];
  if (!previous) return session;
  return {
    ...previous,
    history: session.history.slice(0, -1),
    seen: see(session.seen, previous.remaining),
  };
}

// Actions that animate. While one plays, every other control is ignored, so
// repeated taps can't stack animations, skip cards or record a choice twice.
type Action = "learning" | "known" | "shuffle" | "undo";

// Short text shown above the card after an action. It's also the only
// feedback when the device asks for reduced motion.
type Feedback = {
  id: number;
  text: string;
  tone: "neutral" | "learning" | "known";
};

const FEEDBACK_TEXT = {
  learning: "Still learning",
  known: "Know",
  shuffle: "Cards shuffled",
  undo: "Previous card",
  restart: "Session restarted",
} as const;
const FEEDBACK_MS = 1200;

function makeFeedback(kind: keyof typeof FEEDBACK_TEXT): Feedback {
  return {
    id: Date.now(),
    text: FEEDBACK_TEXT[kind],
    tone: kind === "learning" || kind === "known" ? kind : "neutral",
  };
}

// Durations and easings from the prototype. Marking a card takes twice the
// prototype's 380ms, so the "Marked as …" card can be seen sliding away.
const SORT_MS = 760;
const SORT_EASING = Easing.bezier(0.4, 0, 0.6, 1);
const UNDO_MS = 480;
const UNDO_EASING = Easing.bezier(0.2, 0.75, 0.25, 1);
const SHUFFLE_MS = 680;
const SHUFFLE_EASING = Easing.bezier(0.22, 0.61, 0.36, 1);

// Waits for the decks and saved sessions to finish loading (only takes a moment right
// after logging in), so a saved session is never missed and then saved over.
export default function StudyScreen() {
  // `community` is "1" for "Study this set" on someone else's public deck.
  const { community } = useLocalSearchParams<{ community?: string }>();
  const { isLoading: decksLoading } = useDecks();
  const { isLoading: sessionsLoading } = useSessions();
  if (decksLoading || sessionsLoading) {
    return (
      <PageBackground>
        <View style={styles.loading}>
          <ActivityIndicator color={ORANGE} />
        </View>
      </PageBackground>
    );
  }
  if (community === "1") return <CommunityStudy />;
  return <StudySession />;
}

// "Study this set" from someone else's public deck: loads it from Community and
// studies it read-only (no stars, editing, saved progress or status, and it isn't
// added to the user's library).
function CommunityStudy() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { deck: publicDeck, isLoading } = useCommunityDeck(id);

  // In the same shape as the user's own decks, so the session works the same way.
  const deck = useMemo<Deck | undefined>(
    () =>
      publicDeck
        ? {
            id: publicDeck.id,
            userId: publicDeck.ownerId,
            title: publicDeck.title,
            description: publicDeck.description,
            tags: [],
            isPublic: true,
            createdAt: publicDeck.createdAt,
            copiedFrom: null,
            status: "not_started",
            cards: publicDeck.cards.map((card) => ({ ...card, starred: false })),
          }
        : undefined,
    [publicDeck],
  );

  if (isLoading) {
    return (
      <PageBackground>
        <View style={styles.loading}>
          <ActivityIndicator color={ORANGE} />
        </View>
      </PageBackground>
    );
  }
  // Deleted or made private since it was opened.
  if (!deck) {
    return (
      <PageBackground>
        <View style={styles.loading}>
          <Text style={styles.doneText}>This flashcard set is no longer available.</Text>
          <TextButton
            label="Back to Community Library"
            onPress={() => router.navigate("/community")}
          />
        </View>
      </PageBackground>
    );
  }
  return <StudySession communityDeck={deck} />;
}

// The study session itself. `communityDeck` is set for "Study this set" on
// someone else's deck; otherwise it's one of the user's own decks.
function StudySession({ communityDeck }: { communityDeck?: Deck }) {
  // From the Complete page:
  //   `restarted`: "Restart All Flashcards".
  //   `lastCardId` (with `known` and `learning`, the other cards' marks):
  //     "Back to last question".
  //   `cards`: "Keep Reviewing": only these cards (the ones still being learned).
  // `mode` is "starred" for "Study starred": only the starred cards.
  const params = useLocalSearchParams<{
    id: string;
    lastCardId?: string;
    restarted?: string;
    mode?: string;
    cards?: string;
    known?: string;
    learning?: string;
  }>();
  const { id, lastCardId, restarted, mode } = params;
  const starredOnly = mode === "starred";
  const reviewIds = parseIds(params.cards);
  const reviewing = reviewIds.length > 0;
  const { getDeck, updateCard, deleteCard, updateStatus } = useDecks();
  const deck = communityDeck ?? getDeck(id);
  // Someone else's deck: nothing about it can be changed or saved.
  const readOnly = communityDeck !== undefined;
  const insets = useSafeAreaInsets();
  // 50 from the top of the screen. On phones with a taller status bar, it
  // moves down just enough to stay clear of the clock and battery.
  const screenTop = { paddingTop: Math.max(50, insets.top) };
  const { toggle: toggleStar, failed: starFailed } = useStarToggle(id);
  const { recordStudyDay } = useStreaks();
  const { getSavedSession, saveSession, clearSession } = useSessions();
  // Only a full-deck session saves its place and changes the deck's status.
  // "Back to last question" is a one-card replay of a finished session, and starred
  // and Keep Reviewing sessions are side sessions, so none of them touch it.
  // Someone else's deck (readOnly) never saves progress either.
  const tracksProgress = !lastCardId && !starredOnly && !reviewing && !readOnly;
  // Follows the device setting. When on, actions happen instantly and only the
  // text feedback confirms them.
  const reduceMotion = useReducedMotion();

  // The cards in this session, fixed when it starts. In a starred session,
  // starring or unstarring cards changes the deck for next time but never this list.
  const [sessionCardIds, setSessionCardIds] = useState(() =>
    (deck?.cards ?? [])
      .filter((card) => !starredOnly || card.starred)
      .filter((card) => !reviewing || reviewIds.includes(card.id))
      .map((card) => card.id),
  );
  const [session, setSession] = useState(() => {
    const opening = (() => {
      // Back to last question: only that card is left; the others keep their marks.
      if (lastCardId && sessionCardIds.includes(lastCardId)) {
        const others = (ids: string[]) =>
          ids.filter((cardId) => cardId !== lastCardId && sessionCardIds.includes(cardId));
        return startSession(
          [lastCardId],
          others(parseIds(params.known)),
          others(parseIds(params.learning)),
        );
      }
      // Starred and Keep Reviewing sessions, and someone else's deck (nothing is
      // saved for it), always start from the first card.
      if (starredOnly || reviewing || readOnly) return startSession(sessionCardIds);
      // Pick up where they left off, if this deck has a saved session.
      return resumeSession(sessionCardIds, getSavedSession(id));
    })();
    // Cards already done (Back to last question, or a resumed session) count as viewed.
    const done = sessionCardIds.filter((cardId) => !opening.remaining.includes(cardId));
    return { ...opening, seen: [...done, ...opening.seen] };
  });
  // The "10 cards done!" celebrations already shown in this session (10, 20…), so
  // each appears only once, also after leaving and resuming. A resumed session
  // also counts every 10 its marked cards had already passed.
  const [celebrated, setCelebrated] = useState<number[]>(() => {
    const saved = tracksProgress ? getSavedSession(id) : undefined;
    if (!saved) return [];
    const marked = saved.known.length + saved.learning.length;
    const passed = Array.from(
      { length: Math.floor(marked / MILESTONE_EVERY) },
      (_, index) => (index + 1) * MILESTONE_EVERY,
    );
    return [...new Set([...saved.milestones, ...passed])];
  });
  // Card Orientation from Settings, saved on the account. Changing it turns the
  // current card to the newly chosen first side.
  const {
    termFirst,
    changeOrientation,
    error: orientationError,
    clearError: clearOrientationError,
  } = useCardOrientation(() => setSession((s) => ({ ...s, flipped: false })));

  // Save the user's place whenever the remaining cards change (a ✓, ✗, swipe, shuffle,
  // undo, or deleted card). Once every card is marked, the deck is "Reviewed" and the
  // saved place is forgotten. Only full-deck sessions do this (see tracksProgress).
  // Starts as the opening order, so just opening a deck doesn't save anything; if a
  // resumed session is already finished (null), the first run finishes it.
  const lastSavedRemaining = useRef<string[] | null>(
    session.remaining.length === 0 ? null : session.remaining,
  );
  useEffect(() => {
    if (!deck || !tracksProgress) return;
    if (session.remaining === lastSavedRemaining.current) return;
    lastSavedRemaining.current = session.remaining;
    if (session.remaining.length === 0) {
      clearSession(deck.id).catch(() => {});
      if (deck.status !== "reviewed") {
        // Studying keeps going even if saving the status fails.
        updateStatus(deck.id, "reviewed").catch(() => {});
      }
    } else {
      saveSession(deck.id, {
        remaining: session.remaining,
        cardIds: deck.cards.map((card) => card.id),
        known: session.known,
        learning: session.learning,
        milestones: celebrated,
      });
    }
    // session.known, session.learning and the celebrated milestones only change
    // along with session.remaining.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deck, tracksProgress, session.remaining, saveSession, clearSession, updateStatus]);
  // The unsaved definition while the current card is in editing mode.
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  // The settings popup from the gear button.
  const [showingSettings, setShowingSettings] = useState(false);
  // Break reminders: study time doesn't count while a popup is open.
  const { isOnBreak, breakSecondsLeft, endBreak } = useBreakReminders(
    showingSettings || confirmingDelete,
  );
  // Leaderboard minutes: paused during popups and breaks, and after 2 minutes
  // without touching a card.
  const markActivity = useStudyTimer(showingSettings || confirmingDelete || isOnBreak);

  // The ref blocks a second tap in the same frame; the state re-renders the card.
  const busy = useRef(false);
  const [action, setAction] = useState<Action | null>(null);
  // Coming from "Restart Flashcards", the session opens with that confirmation.
  const [feedback, setFeedback] = useState<Feedback | null>(() =>
    restarted ? makeFeedback("restart") : null,
  );
  const shuffleProgress = useSharedValue(0);
  // The milestone celebration showing now (10, 20, 30…), or null.
  const [milestone, setMilestone] = useState<number | null>(null);

  // Hides the milestone celebration after 3 seconds.
  useEffect(() => {
    if (milestone === null) return;
    const timeout = setTimeout(() => setMilestone(null), MILESTONE_MS);
    return () => clearTimeout(timeout);
  }, [milestone]);

  // The Feed panel is open. Opening it doesn't pause studying, so others still
  // see this user as studying while they look.
  const [feedOpen, setFeedOpen] = useState(false);
  // Where The Feed button's top was when it opened The Feed, so the panel covers it.
  const [feedButtonTop, setFeedButtonTop] = useState<number | null>(null);
  // The high five pop-up to show (high fives close together are grouped), or null.
  const highFive = useHighFivePopups();

  const cards = deck?.cards ?? [];
  const total = sessionCardIds.length;
  const current = cards.find((card) => card.id === session.remaining[0]);
  const viewed = session.seen.length;
  const knownCount = session.known.length;
  const learningCount = session.learning.length;
  const editing = draft !== null;
  const definitionMissing = draft !== null && draft.trim() === "";

  // Study status: the first flip or answer makes a deck "In progress", including a
  // "Reviewed" deck being studied again. (It becomes "Reviewed" once every card is
  // known; see the save effect above.) Just opening a deck doesn't count.
  const markInProgress = () => {
    if (!deck || !tracksProgress || deck.status === "in_progress") return;
    // Studying keeps going even if saving the status fails.
    updateStatus(deck.id, "in_progress").catch(() => {});
  };

  const showFeedback = (kind: keyof typeof FEEDBACK_TEXT) => {
    setFeedback(makeFeedback(kind));
  };

  // Hides each message after a moment. Native screen readers also hear it;
  // web ones read the role="status" pill instead.
  useEffect(() => {
    if (!feedback) return;
    if (Platform.OS !== "web")
      AccessibilityInfo.announceForAccessibility(feedback.text);
    const timeout = setTimeout(() => setFeedback(null), FEEDBACK_MS);
    return () => clearTimeout(timeout);
  }, [feedback]);

  const begin = (next: Action) => {
    if (busy.current) return false;
    busy.current = true;
    markActivity(); // X / check / swipe / shuffle / undo keep the study timer going
    setAction(next);
    showFeedback(next);
    return true;
  };

  const finish = () => {
    busy.current = false;
    setAction(null);
  };

  // X / check / swipe. The card slides off first; the choice is recorded once
  // it's gone, so on the last card the animation ends before the Complete page.
  const sort = (kind: "learning" | "known") => {
    if (!current || editing || !begin(kind)) return;
    if (reduceMotion) commitSort(kind);
  };

  const commitSort = (kind: "learning" | "known") => {
    // The last card goes straight to "Reviewed" instead (no In progress in between).
    if (session.remaining.length > 1) markInProgress();
    setSession(kind === "known" ? markKnown : markLearning);
    celebrateMilestone(knownCount + learningCount + 1);
    finish();
  };

  // Every 10th card marked (10, 20, 30…): the mascot celebration for 3 seconds,
  // once per session (Undo then marking the card again doesn't repeat it). Not on
  // the session's last card, which opens the Complete page instead.
  const celebrateMilestone = (marked: number) => {
    if (marked % MILESTONE_EVERY !== 0 || marked >= total) return;
    if (celebrated.includes(marked)) return;
    setCelebrated([...celebrated, marked]);
    setMilestone(marked);
  };

  const handleShuffle = () => {
    if (session.remaining.length < 2 || editing || !begin("shuffle")) return;
    if (reduceMotion) {
      setSession(shuffle);
      finish();
      return;
    }
    shuffleProgress.set(0);
    shuffleProgress.set(
      withTiming(1, { duration: SHUFFLE_MS, easing: SHUFFLE_EASING }, () => {
        scheduleOnRN(finishShuffle);
      }),
    );
  };

  // The front ghost card now covers the card exactly, so swapping in the new
  // first card underneath it doesn't show a jump.
  const finishShuffle = () => {
    setSession(shuffle);
    shuffleProgress.set(0);
    finish();
  };

  // The previous card slides back in from the left. Progress stays as it is.
  const handleUndo = () => {
    if (session.history.length === 0 || editing || !begin("undo")) return;
    setSession(undo);
    if (reduceMotion) finish();
  };

  const handleFlip = (showingTerm: boolean) => {
    setSession((s) => ({ ...s, flipped: showingTerm !== termFirst }));
    markInProgress();
    markActivity();
    // Any flip makes today a study day for the streak (only saved once a day).
    recordStudyDay();
    // Flipping never changes progress or the counts.
  };

  // Keyboard shortcuts (web, or a hardware keyboard on web):
  //   Enter: flip   ← : Still learning   → : Know   ↓ : shuffle
  // They go through the same paths as the buttons, so the same rules apply
  // (nothing while editing, during an animation, or with a popup open).
  const cardRef = useRef<FlashcardHandle>(null);
  const onStudyKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
    if (editing || showingSettings || confirmingDelete || isOnBreak) return;
    const target = e.target instanceof Element ? e.target : null;
    // Typing in a text box keeps its own keys.
    if (target?.closest("input, textarea, [contenteditable='true']")) return;
    switch (e.key) {
      case "Enter":
        // Enter on a focused button presses that button instead (the card
        // already flips itself when it has focus).
        if (target?.closest("button, a, [role='button'], [role='radio']")) return;
        cardRef.current?.flip();
        break;
      case "ArrowLeft":
        sort("learning");
        break;
      case "ArrowRight":
        sort("known");
        break;
      case "ArrowDown":
        handleShuffle();
        break;
      default:
        return;
    }
    // Stop the page from scrolling on the arrow keys.
    e.preventDefault();
  });
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const listener = (e: KeyboardEvent) => onStudyKey(e);
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, []);

  // Restart Flashcards: clears this session's viewed cards and marks, so the first
  // card appears at 1/N with both counts at 0. The deck, its order and the
  // reminder settings stay as they are. Starred and Keep Reviewing sessions restart
  // their own cards; "Back to last question" restarts the whole deck (or, after a
  // starred session, the starred cards).
  const restart = () => {
    if (lastCardId) {
      router.replace({
        pathname: "/study",
        // Someone else's deck is loaded from Community again.
        params: {
          id,
          restarted: "1",
          ...(starredOnly ? { mode: "starred" } : {}),
          ...(readOnly ? { community: "1" } : {}),
        },
      });
      return;
    }
    setSession(startSession(sessionCardIds));
    // A new session: the "10 cards done!" celebrations start over too.
    setCelebrated([]);
    setMilestone(null);
    showFeedback("restart");
  };

  // Back one page (used by "Back to deck" when a starred session has no cards).
  const exit = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  // Finish: closes the study screen and goes to Your Library (the place is saved,
  // so Start Studying picks up from here later).
  // Someone else's deck goes back to its Community preview instead.
  const finishStudying = () => {
    if (readOnly) router.back();
    else router.dismissTo("/library");
  };

  // Only leave for the Complete page once, even if both reasons below happen together.
  const completed = useRef(false);
  const complete = (params: Record<string, string>) => {
    if (completed.current) return;
    completed.current = true;
    // Someone else's deck isn't in the user's decks, so Complete is told it's a
    // community deck and its name (for the header).
    const extra = readOnly ? { community: "1", title: deck?.title ?? "" } : {};
    router.replace({ pathname: "/complete", params: { ...params, ...extra } });
  };

  // Every card is marked: go to the Complete page with the final counts (they
  // add up to the number of cards in the session). Also send the card answered
  // last, so "Back to last question" can reopen it, and for a Keep Reviewing or
  // starred session, its cards, so Back to last question stays inside that session.
  const answeredLastId = session.history[session.history.length - 1]?.remaining[0];
  useEffect(() => {
    if (total === 0 || current) return;
    complete({
      id,
      known: session.known.join(","),
      learning: session.learning.join(","),
      ...(answeredLastId ? { lastCardId: answeredLastId } : {}),
      ...(reviewing || starredOnly ? { cards: sessionCardIds.join(",") } : {}),
      ...(starredOnly ? { mode: "starred" } : {}),
    });
    // Runs when the last card is marked; the lists are read at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total, current, id, answeredLastId, starredOnly]);

  const startEditing = () => {
    if (!current || busy.current) return;
    setDraft(current.answer);
    setSaveFailed(false);
  };

  const cancelEditing = () => {
    setDraft(null);
    setSaveFailed(false);
  };

  // On failure the draft stays open so the user can try again.
  const saveEdits = async () => {
    if (!deck || !current || draft === null || definitionMissing) return;
    setSaving(true);
    setSaveFailed(false);
    try {
      await updateCard(deck.id, current.id, { answer: draft });
      setDraft(null);
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  };

  // On failure the card stays in the deck and the draft stays open.
  const confirmDelete = async () => {
    setConfirmingDelete(false);
    // A deck always keeps at least one card (the button is disabled too).
    if (!deck || !current || deck.cards.length <= 1) return;
    const cardId = current.id;
    setSaving(true);
    setSaveFailed(false);
    try {
      await deleteCard(deck.id, cardId);
      setSession((s) => removeCard(s, cardId));
      setSessionCardIds((ids) => ids.filter((sessionId) => sessionId !== cardId));
      setDraft(null);
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  };

  if (!deck) return <Text>Deck not found</Text>;

  // Every card is marked: the Complete page opens right away (see above), so
  // only the background shows for that moment.
  if (total > 0 && !current) return <PageBackground>{null}</PageBackground>;

  if (total === 0) {
    return (
      <PageBackground>
        <SafeAreaView
          edges={["bottom", "left", "right"]}
          style={[styles.screen, screenTop]}
        >
          <View style={styles.body}>
            <View style={styles.doneCard}>
              <Text style={styles.doneText}>
                {starredOnly
                  ? "You don’t have any starred terms yet"
                  : "This deck is empty"}
              </Text>
            </View>
            {starredOnly ? (
              <TextButton label="Back to deck" onPress={exit} />
            ) : (
              <TextButton
                label="Back to library"
                onPress={() => router.replace("/library")}
              />
            )}
          </View>
        </SafeAreaView>
      </PageBackground>
    );
  }

  const leaving = action === "learning" ? -1 : action === "known" ? 1 : 0;
  const upNext = cards.find((card) => card.id === session.remaining[1]);

  return (
    <PageBackground>
      <SafeAreaView
        edges={["bottom", "left", "right"]}
        style={[styles.screen, screenTop]}
      >
        <View style={styles.header}>
          <Text role="heading" numberOfLines={1} style={styles.deckTitle}>
            {deck.title}
          </Text>
          {/* Settings and Finish, side by side on the right */}
          <View style={styles.headerButtons}>
            {/* Settings: Card Orientation, Break Reminders, Restart Flashcards */}
            <Pressable
              role="button"
              accessibilityLabel="Study settings"
              onPress={() => setShowingSettings(true)}
              disabled={editing}
              style={[styles.settingsButton, editing && styles.disabled]}
            >
              <GearIcon color={ORANGE} />
            </Pressable>
            <Pressable
              role="button"
              onPress={finishStudying}
              disabled={editing}
              style={[styles.finishButton, editing && styles.disabled]}
            >
              <Text style={styles.finishText}>Exit</Text>
            </Pressable>
          </View>
        </View>

        <KeyboardAvoidingView
          style={[styles.body, editing && styles.bodyEditing]}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.summary}>
            <ProgressBar viewed={viewed} total={total} />
            <View style={styles.counters}>
              <Counter
                label="Still learning"
                count={learningCount}
                tone="learning"
              />
              <Counter label="Know" count={knownCount} tone="known" />
            </View>
            {/* "10 cards done!" over the progress area only, never the card or its
                buttons. Swipe it up to close it early; it also leaves on its own. */}
            {milestone !== null && (
              <View style={styles.milestone} pointerEvents="box-none">
                <CelebrationToast
                  key={milestone}
                  message={`${milestone} cards done! Keep hopping forward!`}
                  compact
                  swipeUp
                  onDismiss={() => setMilestone(null)}
                />
              </View>
            )}
          </View>

          {current && draft !== null ? (
            <View style={styles.editor}>
              {/* "Edit definition" sits on the same stack as the card (mockup
                  "Flashcard buttons greyed out when editing") */}
              <View style={styles.stage}>
                {session.remaining.length > 1 && (
                  <View aria-hidden pointerEvents="none" style={[styles.ghostCard, styles.stackEdge]} />
                )}
                <CardEditor
                  definition={draft}
                  onChange={setDraft}
                  onDelete={() => setConfirmingDelete(true)}
                  onCancel={cancelEditing}
                  onSave={saveEdits}
                  disabled={saving}
                  canSave={!definitionMissing}
                  // A deck always keeps at least one card
                  canDelete={deck.cards.length > 1}
                />
              </View>
              {definitionMissing && (
                <Text role="alert" style={styles.errorText}>
                  Please enter a definition
                </Text>
              )}
              {saveFailed && (
                <Text role="alert" style={styles.errorText}>
                  {SAVE_ERROR}
                </Text>
              )}
            </View>
          ) : current ? (
            <View style={styles.stage}>
              {/* The second card peeking out behind (mockups), while there's more
                  than one card left. Shuffle draws its own cards instead. */}
              {action !== "shuffle" && session.remaining.length > 1 && (
                <View aria-hidden pointerEvents="none" style={[styles.ghostCard, styles.stackEdge]} />
              )}
              {action === "shuffle" && (
                <ShuffleGhost progress={shuffleProgress} layer="base" />
              )}
              {action === "shuffle" && (
                <ShuffleGhost progress={shuffleProgress} layer="behind" />
              )}
              <ShufflingCard progress={shuffleProgress}>
                {/* Remount on every choice, undo or deletion, so the card resets its
                    position and appears with the side recorded in the session. */}
                {/* While a card is being marked, the next one waits underneath (on a
                    small stack), exactly where it will be, so it's revealed as the
                    marked card slides away (Sprint 5 mockups). */}
                {(action === "learning" || action === "known") && (
                  <NextCardStack card={upNext} readOnly={readOnly} termFirst={termFirst} />
                )}
                <SwipeableCard
                  key={`${session.history.length}-${current.id}`}
                  card={current}
                  showingTerm={session.flipped ? !termFirst : termFirst}
                  locked={action !== null}
                  leaving={reduceMotion ? 0 : leaving}
                  enterFromLeft={action === "undo" && !reduceMotion}
                  onFlip={handleFlip}
                  // No editing or starring someone else's deck
                  onEdit={readOnly ? undefined : startEditing}
                  onSwipe={(direction) =>
                    sort(direction > 0 ? "known" : "learning")
                  }
                  onLeft={(direction) =>
                    commitSort(direction > 0 ? "known" : "learning")
                  }
                  onEntered={finish}
                  onToggleStar={readOnly ? undefined : () => toggleStar(current)}
                  cardRef={cardRef}
                />
              </ShufflingCard>
              {action === "shuffle" && (
                <ShuffleGhost progress={shuffleProgress} layer="front" />
              )}
            </View>
          ) : null}

          {/* X on the left, check on the right, matching the counters above;
              shuffle and undo in the middle. */}
          <View style={styles.actions}>
            <IconButton
              label="Still learning"
              icon={CancelIcon}
              variant="learning"
              onPress={() => sort("learning")}
              disabled={!current || editing}
            />
            <View style={styles.middleButtons}>
              <IconButton
                label="Shuffle cards"
                icon={ShuffleIcon}
                onPress={handleShuffle}
                disabled={session.remaining.length < 2 || editing}
              />
              <IconButton
                label="Undo"
                icon={UndoIcon}
                onPress={handleUndo}
                disabled={session.history.length === 0 || editing}
              />
            </View>
            <IconButton
              label="Know"
              icon={CheckIcon}
              variant="known"
              onPress={() => sort("known")}
              disabled={!current || editing}
            />
          </View>

          {/* The Feed button, under the study buttons (hidden while editing a card) */}
          {!editing && (
            <FeedBar
              onOpen={(buttonTop) => {
                setFeedButtonTop(buttonTop);
                setFeedOpen(true);
              }}
            />
          )}

          {starFailed && (
            <Text role="alert" style={styles.errorText}>
              {STAR_ERROR}
            </Text>
          )}
        </KeyboardAvoidingView>

        {feedback && <FeedbackPill key={feedback.id} feedback={feedback} />}

        <DeleteConfirmation
          visible={confirmingDelete}
          onCancel={() => setConfirmingDelete(false)}
          onConfirm={confirmDelete}
        />

        <StudySettings
          visible={showingSettings}
          onClose={() => {
            setShowingSettings(false);
            clearOrientationError();
          }}
          termFirst={termFirst}
          orientationError={orientationError}
          onChangeOrientation={changeOrientation}
          onRestart={restart}
        />

        <BreakTimeDialog
          visible={isOnBreak}
          secondsLeft={breakSecondsLeft}
          onDismiss={endBreak}
        />
      </SafeAreaView>

      {/* The Feed panel, over the whole study screen */}
      <FeedPanel
        visible={feedOpen}
        coverFrom={feedButtonTop}
        onClose={() => setFeedOpen(false)}
      />

      {/* A high five received, shown on top of everything, even The Feed */}
      {highFive && <HighFivePopup key={highFive.id} senders={highFive.senders} />}
    </PageBackground>
  );
}

// The fill grows smoothly as each new card appears. Starred
// sessions use the same "2/5 viewed", counting only the cards in the session.
function ProgressBar({ viewed, total }: { viewed: number; total: number }) {
  const percent = useSharedValue((viewed / total) * 100);

  useEffect(() => {
    percent.set(withTiming((viewed / total) * 100, { duration: 240 }));
  }, [viewed, total, percent]);

  const fillStyle = useAnimatedStyle(() => ({ width: `${percent.get()}%` }));

  return (
    <View
      style={styles.progress}
      accessible
      accessibilityLabel={`${viewed} of ${total} cards viewed`}
    >
      <Text style={styles.progressText}>
        {viewed}/{total} viewed
      </Text>
      <View style={styles.progressTrack}>
        <Animated.View style={[styles.progressFill, fillStyle]} />
      </View>
    </View>
  );
}

// A count in a small outlined box: "[0] Still learning" on the left,
// "Know [0]" on the right.
function Counter({
  label,
  count,
  tone,
}: {
  label: string;
  count: number;
  tone: "learning" | "known";
}) {
  const color = tone === "learning" ? LEARNING_COLOR : KNOWN_COLOR;
  const box = (
    <View style={[styles.counterBox, { borderColor: color }]}>
      <Text style={[styles.counterText, { color }]}>{count}</Text>
    </View>
  );
  const text = <Text style={[styles.counterText, { color }]}>{label}</Text>;
  return (
    <View
      style={styles.counter}
      accessible
      accessibilityLabel={`${label}: ${count}`}
    >
      {tone === "learning" ? (
        <>
          {box}
          {text}
        </>
      ) : (
        <>
          {text}
          {box}
        </>
      )}
    </View>
  );
}

// Pops in near the bottom of the screen, then the screen removes it after FEEDBACK_MS.
function FeedbackPill({ feedback }: { feedback: Feedback }) {
  const shown = useSharedValue(0);

  useEffect(() => {
    shown.set(
      withTiming(1, { duration: 180, easing: Easing.out(Easing.ease) }),
    );
  }, [shown]);

  const style = useAnimatedStyle(() => ({
    opacity: shown.get(),
    transform: [
      { translateY: (1 - shown.get()) * 6 },
      { scale: 0.9 + shown.get() * 0.1 },
    ],
  }));

  return (
    <View style={styles.feedbackSlot} pointerEvents="none">
      <Animated.View
        role="status"
        aria-live="polite"
        style={[
          styles.feedback,
          feedback.tone === "learning" && styles.feedbackLearning,
          feedback.tone === "known" && styles.feedbackKnown,
          style,
        ]}
      >
        <Text
          style={[
            styles.feedbackText,
            feedback.tone === "learning" && styles.feedbackTextLearning,
            feedback.tone === "known" && styles.feedbackTextKnown,
          ]}
        >
          {feedback.text}
        </Text>
      </Animated.View>
    </View>
  );
}

// Shuffle: the current card nudges back while a blank card from behind the deck
// swings out to the right and comes around to the front. Both blanks are the
// same card; "behind" shows for the first part and "front" for the rest, which
// avoids animating zIndex. "base" is a second card under the deck for depth.
function ShufflingCard({
  progress,
  children,
}: {
  progress: SharedValue<number>;
  children: ReactNode;
}) {
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      transform: [
        { translateX: interpolate(p, [0, 0.52, 1], [0, -18, -10]) },
        { scale: interpolate(p, [0, 0.52, 1], [1, 0.985, 0.965]) },
        { rotate: `${interpolate(p, [0, 0.52, 1], [0, -1.5, -0.5])}deg` },
      ],
    };
  });
  return (
    <Animated.View style={[styles.stageFill, style]}>{children}</Animated.View>
  );
}

function ShuffleGhost({
  progress,
  layer,
}: {
  progress: SharedValue<number>;
  layer: "base" | "behind" | "front";
}) {
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    if (layer === "base") {
      return {
        transform: [
          { translateX: interpolate(p, [0, 0.55, 1], [9, 5, 0]) },
          { translateY: interpolate(p, [0, 0.55, 1], [-8, -5, 0]) },
          { scale: interpolate(p, [0, 0.55, 1], [0.97, 0.98, 1]) },
        ],
      };
    }
    const atFront = p >= 0.44;
    return {
      opacity: (layer === "front") === atFront ? 1 : 0,
      transform: [
        { translateX: interpolate(p, [0, 0.43, 0.72, 1], [13, 48, 16, 0]) },
        { translateY: interpolate(p, [0, 0.43, 0.72, 1], [-11, 1, 0, 0]) },
        { scale: interpolate(p, [0, 0.43, 0.72, 1], [0.955, 0.98, 1.005, 1]) },
        { rotate: `${interpolate(p, [0, 0.43, 0.72, 1], [0, 3.5, 1, 0])}deg` },
      ],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.ghostCard, style]} />
  );
}

// How far (px) the card must be dragged to count as a swipe, unless flicked.
const SWIPE_DISTANCE = 120;
const SWIPE_VELOCITY = 800;

type SwipeableCardProps = {
  card: Card;
  showingTerm: boolean;
  // While true, the card can't be dragged or flipped.
  locked: boolean;
  // -1 or 1 slides the card off to that side, then calls onLeft.
  leaving: -1 | 0 | 1;
  // Read on mount only: slide in from the left (Undo), then call onEntered.
  enterFromLeft: boolean;
  onFlip: (showingTerm: boolean) => void;
  // Left out for someone else's deck, which hides the edit and star buttons.
  onEdit?: () => void;
  onSwipe: (direction: -1 | 1) => void;
  onLeft: (direction: -1 | 1) => void;
  onEntered: () => void;
  // Left out for someone else's deck, which hides the star button.
  onToggleStar?: () => void;
  // Passed to the Flashcard, so the screen can flip it from the keyboard.
  cardRef: Ref<FlashcardHandle>;
};

// Drag the card left for "Still learning" or right for "Know"; the buttons do
// the same thing. Short drags spring back; taps still reach the card so it can flip.
function SwipeableCard({
  card,
  showingTerm,
  locked,
  leaving,
  enterFromLeft,
  onFlip,
  onEdit,
  onSwipe,
  onLeft,
  onEntered,
  onToggleStar,
  cardRef,
}: SwipeableCardProps) {
  const { width } = useWindowDimensions();
  const [startsOffscreen] = useState(enterFromLeft);
  const translateX = useSharedValue(startsOffscreen ? -1.05 * width : 0);
  const opacity = useSharedValue(startsOffscreen ? 0.45 : 1);
  // 0 while an undone card slides back in from the left, so it doesn't show
  // "Marked as still learning" on the way; 1 once it's back in place.
  const showMarks = useSharedValue(startsOffscreen ? 0 : 1);

  useEffect(() => {
    if (!startsOffscreen) return;
    opacity.set(withTiming(1, { duration: UNDO_MS, easing: UNDO_EASING }));
    translateX.set(
      withTiming(0, { duration: UNDO_MS, easing: UNDO_EASING }, () => {
        showMarks.set(1);
        scheduleOnRN(onEntered);
      }),
    );
    // Only on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (leaving === 0) return;
    const direction = leaving;
    translateX.set(
      withTiming(
        direction * 1.15 * width,
        { duration: SORT_MS, easing: SORT_EASING },
        () => {
          scheduleOnRN(onLeft, direction);
        },
      ),
    );
    // Only when asked to leave.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving]);

  const pan = Gesture.Pan()
    .enabled(!locked)
    .activeOffsetX([-15, 15])
    .failOffsetY([-15, 15])
    .onUpdate((e) => {
      translateX.set(e.translationX);
    })
    .onEnd((e) => {
      const direction = e.translationX > 0 ? 1 : -1;
      const swiped =
        Math.abs(e.translationX) > SWIPE_DISTANCE ||
        (Math.abs(e.velocityX) > SWIPE_VELOCITY &&
          Math.sign(e.velocityX) === direction);
      if (!swiped) {
        translateX.set(withSpring(0));
        return;
      }
      // The screen records the choice and sets `leaving`, which finishes the slide.
      scheduleOnRN(onSwipe, direction);
    });

  // Tilts 8° by the time it's 40% of the way to the edge (as in the mockups),
  // then up to 12° as it leaves. It stays solid until it's mostly off screen,
  // so the "Marked as …" card can be read as it goes.
  const swipeStyle = useAnimatedStyle(() => {
    const x = translateX.get();
    return {
      opacity:
        opacity.get() *
        interpolate(Math.abs(x), [0.6 * width, 1.15 * width], [1, 0], Extrapolation.CLAMP),
      transform: [
        { translateX: x },
        {
          rotate: `${interpolate(
            x,
            [-1.15 * width, -0.4 * width, 0, 0.4 * width, 1.15 * width],
            [-12, -8, 0, 8, 12],
            Extrapolation.CLAMP,
          )}deg`,
        },
      ],
    };
  });

  // Dragging right turns the card green ("Marked as known"), left turns it
  // orange ("Marked as still learning"), fully by the point where letting go
  // counts. The X and check buttons slide it the same way, so it turns too.
  const knownStyle = useAnimatedStyle(() => ({
    opacity:
      showMarks.get() *
      interpolate(translateX.get(), [0, SWIPE_DISTANCE], [0, 1], Extrapolation.CLAMP),
  }));
  const learningStyle = useAnimatedStyle(() => ({
    opacity:
      showMarks.get() *
      interpolate(-translateX.get(), [0, SWIPE_DISTANCE], [0, 1], Extrapolation.CLAMP),
  }));

  // The side showing right now, repeated on the colored card.
  const faceText = showingTerm
    ? card.term.trim() === ""
      ? MISSING_TERM_TEXT
      : card.term
    : card.answer;

  // The deck store saves the back of a card as 'answer'; the card calls it 'definition'.
  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.stageFill, swipeStyle]}>
        <Flashcard
          ref={cardRef}
          term={card.term}
          definition={card.answer}
          onEdit={onEdit}
          showingTerm={showingTerm}
          onFlip={onFlip}
          disabled={locked}
          starred={card.starred}
          onToggleStar={onToggleStar}
        />
        <MarkedCard kind="known" text={faceText} style={knownStyle} />
        <MarkedCard kind="learning" text={faceText} style={learningStyle} />
      </Animated.View>
    </GestureDetector>
  );
}

const MARKED = {
  known: {
    label: "Marked as known",
    card: { backgroundColor: "#C6E8CD", borderColor: GREEN_800 },
    badge: { background: "#EAF7ED", border: "#2E9E4B", text: "#2E9E4B" },
  },
  learning: {
    label: "Marked as still learning",
    card: { backgroundColor: ORANGE_100, borderColor: ORANGE },
    badge: { background: "#FFF4EA", border: ORANGE, text: ORANGE },
  },
} as const;

// The colored card laid over a card being marked (Sprint 5 mockups "Known" and
// "Still Learning"): the same text, tinted green or orange, with a "Marked as …"
// badge in the top corner that stays on screen as the card leaves. Screen
// readers get the "Know" / "Still learning" message instead, so it's hidden.
function MarkedCard({
  kind,
  text,
  style,
}: {
  kind: "known" | "learning";
  text: string;
  style: ComponentProps<typeof Animated.View>["style"];
}) {
  const marked = MARKED[kind];
  return (
    <Animated.View
      aria-hidden
      pointerEvents="none"
      style={[styles.markedCard, marked.card, style]}
    >
      <View
        style={[
          styles.markedBadge,
          kind === "known" ? styles.markedBadgeLeft : styles.markedBadgeRight,
          { backgroundColor: marked.badge.background, borderColor: marked.badge.border },
        ]}
      >
        <Text style={[styles.markedBadgeText, { color: marked.badge.text }]}>
          {marked.label}
        </Text>
        <CheckIcon color={marked.badge.text} size={14} />
      </View>
      <Text style={styles.markedText}>{text}</Text>
    </Animated.View>
  );
}

// The next card, waiting under the one being marked (on top of the stack's
// back card). It can't be touched; it's replaced
// by the real (identical) card once the marked one is gone. The edit and star
// buttons are drawn but do nothing, so nothing jumps when it takes over.
function NextCardStack({
  card,
  readOnly,
  termFirst,
}: {
  card: Card | undefined;
  readOnly: boolean;
  termFirst: boolean;
}) {
  if (!card) return null;
  return (
    <View aria-hidden pointerEvents="none" style={styles.stageFill}>
      <Flashcard
        term={card.term}
        definition={card.answer}
        showingTerm={termFirst}
        disabled
        onEdit={readOnly ? undefined : () => {}}
        starred={card.starred}
        onToggleStar={readOnly ? undefined : () => {}}
      />
    </View>
  );
}

type DeleteConfirmationProps = {
  visible: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

// A modal rather than Alert.alert, which does nothing on web.
function DeleteConfirmation({
  visible,
  onCancel,
  onConfirm,
}: DeleteConfirmationProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.backdrop}>
        <PopupBackdrop />
        <View style={styles.dialog} role="alertdialog" aria-modal>
          <View style={styles.dialogTextGroup}>
            <Text style={styles.dialogTitle}>Delete this card?</Text>
            <Text style={styles.dialogText}>
              This card will be permanently removed from your study set. This action cannot
              be undone.
            </Text>
          </View>
          <Pressable
            role="button"
            onPress={onConfirm}
            style={({ pressed }) => [styles.dialogDelete, pressed && styles.dialogPressed]}
          >
            <Text style={styles.dialogDeleteText}>Delete card</Text>
          </Pressable>
          <Pressable
            role="button"
            onPress={onCancel}
            style={({ pressed }) => [styles.dialogCancel, pressed && styles.dialogPressed]}
          >
            <Text style={styles.dialogCancelText}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

type IconButtonProps = {
  label: string;
  // A system symbol by name, or one of our own SVG icons (shuffle, undo).
  icon: SymbolViewProps["name"] | ComponentType<{ color: ColorValue; size?: number }>;
  onPress: () => void;
  disabled?: boolean;
  // "learning" is filled orange (X), "known" filled green (check);
  // the default is outlined in orange (shuffle, undo).
  variant?: "outline" | "learning" | "known";
};

function IconButton({
  label,
  icon,
  onPress,
  disabled,
  variant = "outline",
}: IconButtonProps) {
  const filled = variant !== "outline";
  return (
    <Pressable
      role="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.iconButton,
        variant === "learning" && styles.iconButtonLearning,
        variant === "known" && styles.iconButtonKnown,
        pressed &&
          (filled ? styles.iconButtonFilledPressed : styles.iconButtonPressed),
        // Greyed out (e.g. while editing a definition, as in the mockup)
        disabled && (filled ? styles.iconButtonFilledDisabled : styles.iconButtonOutlineDisabled),
      ]}
    >
      {typeof icon === "function" ? (
        // The SVGs have padding inside their 24×24 box, so they're drawn at full size.
        createElement(icon, { color: filled ? "#FFFFFF" : ORANGE, size: 24 })
      ) : (
        <SymbolView name={icon} size={22} tintColor={filled ? "#FFFFFF" : ORANGE} />
      )}
    </Pressable>
  );
}

type TextButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  primary?: boolean;
  destructive?: boolean;
  wide?: boolean;
};

function TextButton({
  label,
  onPress,
  disabled,
  primary,
  destructive,
  wide,
}: TextButtonProps) {
  return (
    <Pressable
      role="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.textButton,
        primary && styles.textButtonPrimary,
        destructive && styles.textButtonDestructive,
        wide && styles.textButtonWide,
        pressed && styles.textButtonPressed,
        disabled && styles.disabled,
      ]}
    >
      <Text
        style={[
          styles.textButtonText,
          primary && styles.textButtonTextPrimary,
          destructive && styles.textButtonTextDestructive,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

// Matches the lo-fi wireframes (design/card-term.png, design/card-definition.png).
const styles = StyleSheet.create({
  // Centers the spinner while decks and saved sessions load.
  loading: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  screen: {
    // Layout: padding 50 24 0 24, gap 36. The top 50 is set in the
    // component (screenTop) so it can stay clear of the status bar.
    flex: 1,
    paddingHorizontal: 24,
    gap: 36, // between the header and the "n/N viewed" progress
  },
  // Deck name on the left, settings + Finish on the right.
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  // Settings and Finish side by side.
  headerButtons: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12, // between settings and Finish
  },
  settingsButton: {
    height: 40,
    padding: 8,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ORANGE,
  },
  deckTitle: {
    flexShrink: 1,
    color: "#131927",
    fontFamily: "Inter_600SemiBold",
    fontSize: 18,
    lineHeight: 24,
  },
  // Same size and color as the Complete page's Exit button.
  finishButton: {
    width: 85,
    minHeight: 40,
    paddingVertical: 12,
    paddingHorizontal: 16,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    backgroundColor: ORANGE,
  },
  finishText: {
    color: "#FFFFFF",
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 16,
  },
  // Progress, card and buttons, starting at the top under the header.
  body: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-start",
    gap: 32,
  },
  // Tighter, so the editor and its buttons fit on small screens.
  bodyEditing: {
    gap: 20,
  },
  // Progress bar and counters, as wide as the card so the counters line up
  // with its edges.
  summary: {
    width: "100%",
    maxWidth: 480,
    gap: 16,
  },
  // The milestone celebration, laid over the progress bar and counters
  milestone: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 10,
    elevation: 10,
  },
  progress: {
    width: "100%",
    alignItems: "center",
    gap: 12,
  },
  progressText: {
    color: "#131927",
    textAlign: "center",
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  counters: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  counter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  counterBox: {
    minWidth: 29,
    height: 24,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    borderWidth: 1,
  },
  counterText: {
    fontFamily: "Inter_500Medium",
    fontSize: 10,
    lineHeight: 12,
  },
  progressTrack: {
    width: "100%",
    height: 8,
    borderRadius: 999,
    backgroundColor: "#FFD3B3", // light peach
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: ORANGE,
  },
  // Same size as the card, so the shuffle's ghost cards line up with it.
  stage: {
    width: "100%",
    maxWidth: 480,
    aspectRatio: 345 / 330,
  },
  stageFill: {
    ...StyleSheet.absoluteFill,
  },
  ghostCard: {
    ...StyleSheet.absoluteFill,
    borderRadius: CARD_RADIUS,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    backgroundColor: "#FFFFFF",
  },
  // The second card of the stack, peeking out to the right and below the card
  // (mockup "Study Milestone Mascot Celebrations").
  stackEdge: {
    transform: [{ translateX: 10 }, { translateY: 5 }],
    boxShadow: "0 4px 12px 0 rgba(19, 25, 39, 0.14)",
  },
  // Same size, corners and text placement as the Flashcard underneath.
  markedCard: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    paddingTop: 56,
    paddingBottom: 48,
    paddingHorizontal: 24,
    borderRadius: CARD_RADIUS,
    borderWidth: 1,
    boxShadow: "0 8px 24px 0 rgba(19, 25, 39, 0.18)",
  },
  markedText: {
    color: "#131927",
    fontFamily: "Inter_400Regular",
    fontSize: 16,
    lineHeight: 24,
    textAlign: "center",
  },
  // "Marked as known ✓" / "Marked as still learning ✓"
  markedBadge: {
    position: "absolute",
    top: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  // On the side that stays on screen longest: left when sliding right, and the
  // other way around.
  markedBadgeLeft: {
    left: 14,
  },
  markedBadgeRight: {
    right: 14,
  },
  markedBadgeText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 11,
    lineHeight: 14,
  },
  // Near the bottom of the screen, clear of the card and buttons.
  feedbackSlot: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 24,
    alignItems: "center",
  },
  feedback: {
    minWidth: 116,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#E2C3A8",
    backgroundColor: "#FFFFFF",
  },
  feedbackLearning: {
    borderColor: "#E7AAA8",
  },
  feedbackKnown: {
    borderColor: "#9CC9A6",
  },
  feedbackText: {
    color: "#8E3B03",
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    lineHeight: 16,
  },
  feedbackTextLearning: {
    color: LEARNING_COLOR,
  },
  feedbackTextKnown: {
    color: KNOWN_COLOR,
  },
  editor: {
    width: "100%",
    alignItems: "center",
    gap: 12,
  },
  errorText: {
    color: "#C62828",
    fontSize: 13,
    textAlign: "center",
  },
  doneCard: {
    width: "100%",
    maxWidth: 480,
    aspectRatio: 345 / 330,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#000",
  },
  doneText: {
    color: "#000000",
    fontSize: 17,
    textAlign: "center",
  },
  actions: {
    width: "100%",
    maxWidth: 480,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  middleButtons: {
    flexDirection: "row",
    gap: 4,
  },
  iconButton: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ORANGE,
    backgroundColor: "#FFFFFF",
  },
  iconButtonLearning: {
    backgroundColor: ORANGE,
  },
  iconButtonKnown: {
    borderColor: KNOWN_COLOR,
    backgroundColor: KNOWN_COLOR,
  },
  iconButtonPressed: {
    backgroundColor: "#FFF5EB",
  },
  iconButtonFilledPressed: {
    opacity: 0.8,
  },
  // Disabled: the filled X and check fade to a muted color; shuffle and undo
  // turn grey (mockup "Flashcard buttons greyed out when editing").
  iconButtonFilledDisabled: {
    opacity: 0.45,
  },
  iconButtonOutlineDisabled: {
    opacity: 0.5,
    backgroundColor: "#E5E7EA", // Grey-200
  },
  disabled: {
    opacity: 0.4,
  },
  textButton: {
    minWidth: 110,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#000",
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: "#FFFFFF",
  },
  textButtonPrimary: {
    borderColor: ORANGE,
    backgroundColor: ORANGE,
  },
  textButtonDestructive: {
    borderColor: "#C62828",
  },
  textButtonWide: {
    alignSelf: "stretch",
  },
  textButtonPressed: {
    opacity: 0.7,
  },
  textButtonText: {
    color: "#000000",
    fontSize: 15,
  },
  textButtonTextPrimary: {
    color: "#FFFFFF",
  },
  textButtonTextDestructive: {
    color: "#C62828",
  },
  backdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  // "Delete this card?" (Sprint 5 wireframe "Delete Card Confirmation")
  dialog: {
    width: "100%",
    maxWidth: 350,
    gap: 16,
    paddingVertical: 28,
    paddingHorizontal: 24,
    borderRadius: 16,
    backgroundColor: "#F9FAFB", // Grey-50
    boxShadow: "0 8px 32px 0 rgba(19, 25, 39, 0.19)",
  },
  dialogTextGroup: {
    gap: 8,
    marginBottom: 8,
  },
  dialogTitle: {
    color: "#131927",
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 24,
  },
  dialogText: {
    color: "#6D717F",
    textAlign: "center",
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  // Filled orange in the wireframe (not red), with Cancel outlined below it.
  dialogDelete: {
    height: 48,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    backgroundColor: ORANGE,
  },
  dialogDeleteText: {
    color: "#FFFFFF",
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 20,
  },
  dialogCancel: {
    height: 48,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ORANGE,
    backgroundColor: "#FFFFFF",
  },
  dialogCancelText: {
    color: ORANGE,
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 20,
  },
  dialogPressed: {
    opacity: 0.8,
  },
});
