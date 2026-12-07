import StarButton from "@/components/StarButton";
import { PencilIcon } from "@/components/Icons";
import { ORANGE, ORANGE_100, TEXT_BLACK, WHITE } from "@/constants/theme";
import { type Ref, useEffect, useImperativeHandle, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Platform,
  Pressable,
  type ScrollView as RNScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ScrollView } from "react-native-gesture-handler";
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

type FlashcardProps = {
  term: string;
  definition: string;
  // Shows an edit button in the top-right corner of the Definition side when provided.
  onEdit?: () => void;
  // Optional controlled mode: lets a practice session remember which side was
  // showing (e.g. so Undo can restore it). Omit both to let the card manage itself.
  showingTerm?: boolean;
  onFlip?: (showingTerm: boolean) => void;
  // Ignores taps, e.g. while the card is sliding away.
  disabled?: boolean;
  // Shows a star button in the top-right corner of the Term side when
  // onToggleStar is provided, with a short confirmation after starring.
  // Starring never flips the card.
  starred?: boolean;
  onToggleStar?: () => void;
  // Lets the screen flip the card from the keyboard, the same way a tap does.
  ref?: Ref<FlashcardHandle>;
};

export type FlashcardHandle = { flip: () => void };

// Rounded corners of the card (also used by Study for the cards around it).
export const CARD_RADIUS = 8;

// The card's thin border (Grey-200), also used by Study for the cards around it.
export const CARD_BORDER = "#E5E7EA";

// Each half of the flip (turning edge-on, then turning back face-up).
const HALF_FLIP_MS = 150;

export const MISSING_TERM_TEXT = "This card doesn’t have a term yet.";

// The confirmation shown next to the star right after starring a card.
const STARRED_MESSAGE = "You just starred a card! ⭐";
const STARRED_TOOLTIP_MS = 3000;

// A single practice card. The term is on the front, the definition on the back,
// and only one side is visible at a time. Click/tap flips it; on web, Space or
// Enter flips it while focused (react-native-web handles keys for role="button").
// Taps during a flip are ignored, so repeated taps never stack up.
// To reset a new card to its term side, render it with a new `key`.
//
// Text too long for the card scrolls inside it (drag, mouse wheel, or arrow
// keys while focused). A scroll cancels the press, so it never flips the card.
export default function Flashcard({
  term,
  definition,
  onEdit,
  showingTerm,
  onFlip,
  disabled,
  starred = false,
  onToggleStar,
  ref,
}: FlashcardProps) {
  const [internalShowingTerm, setInternalShowingTerm] = useState(true);
  const isControlled = showingTerm !== undefined;
  const isShowingTerm = isControlled ? showingTerm : internalShowingTerm;

  // The side actually rendered lags behind `isShowingTerm` so the text can swap
  // while the card is edge-on, halfway through the flip animation.
  const [renderedShowingTerm, setRenderedShowingTerm] = useState(isShowingTerm);
  const rotation = useSharedValue(0);
  // True from a tap until the card is face-up again.
  const flipping = useRef(false);
  const scrollRef = useRef<RNScrollView>(null);

  function finishFlip() {
    flipping.current = false;
  }

  useEffect(() => {
    if (renderedShowingTerm === isShowingTerm) {
      // Flipped back before the first half finished: turn face-up again
      // (this also cancels the pending swap below).
      rotation.set(withTiming(0, { duration: HALF_FLIP_MS }));
      return;
    }
    rotation.set(withTiming(90, { duration: HALF_FLIP_MS }, (finished) => {
      if (finished) scheduleOnRN(setRenderedShowingTerm, isShowingTerm);
    }));
    // Only react to the requested side changing, not to the swap itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isShowingTerm]);

  useEffect(() => {
    rotation.set(withTiming(0, { duration: HALF_FLIP_MS }, () => {
      scheduleOnRN(finishFlip);
    }));
  }, [renderedShowingTerm, rotation]);

  // Each side starts scrolled to the top.
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [renderedShowingTerm]);

  // Reanimated's default reduceMotion setting follows the OS: with reduced motion
  // on, the side swaps instantly with no rotation.
  const flipStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 800 }, { rotateY: `${rotation.get()}deg` }],
  }));

  // "You just starred a card! ⭐": shown right after the outlined star is tapped.
  // Each showing gets a new id, so starring again restarts the 3-second timer.
  // It goes away after 3 seconds, on a flip, when the card starts leaving
  // (`disabled`), or if the star turns back off (unstarred, or the save failed).
  // A new card is a new Flashcard, so moving on never carries it over.
  const [starredTooltipId, setStarredTooltipId] = useState<number | null>(null);
  const showingStarredTooltip =
    starredTooltipId !== null && starred && isShowingTerm && !disabled;

  useEffect(() => {
    if (starredTooltipId === null) return;
    if (Platform.OS !== "web") AccessibilityInfo.announceForAccessibility(STARRED_MESSAGE);
    const timeout = setTimeout(() => setStarredTooltipId(null), STARRED_TOOLTIP_MS);
    return () => clearTimeout(timeout);
  }, [starredTooltipId]);

  const toggleStar = () => {
    if (!onToggleStar) return;
    // Only starring confirms; unstarring just empties the star.
    setStarredTooltipId(starred ? null : Date.now());
    onToggleStar();
  };

  const flip = () => {
    if (disabled || flipping.current) return;
    flipping.current = true;
    setStarredTooltipId(null);
    const next = !isShowingTerm;
    if (!isControlled) setInternalShowingTerm(next);
    onFlip?.(next);
  };

  useImperativeHandle(ref, () => ({ flip }));

  const termText = term.trim() === "" ? MISSING_TERM_TEXT : term;

  return (
    <Animated.View style={[styles.container, flipStyle]}>
      <ScrollView ref={scrollRef} style={styles.card} contentContainerStyle={styles.scrollContent}>
        <Pressable
          role="button"
          accessibilityLabel={isShowingTerm ? `Term: ${termText}` : `Definition: ${definition}`}
          accessibilityHint="Flips the card to its other side"
          onPress={flip}
          style={({ pressed }) => [
            styles.face,
            (onEdit || onToggleStar) && styles.faceWithButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.text}>{renderedShowingTerm ? termText : definition}</Text>
        </Pressable>
      </ScrollView>
      {/* Which side this is, and how to flip it. They swap with the text, halfway
          through the flip. Screen readers get this from the press's label and hint. */}
      <Text aria-hidden pointerEvents="none" style={styles.sideLabel}>
        {renderedShowingTerm ? "Term" : "Definition"}
      </Text>
      <Text aria-hidden pointerEvents="none" style={styles.hint}>
        Tap card to flip
      </Text>
      {/* The star is on the Term side only (it swaps with the text, halfway
          through the flip). To star from the Definition side, flip back first. */}
      {onToggleStar && renderedShowingTerm && (
        <View style={styles.cornerButton}>
          <StarButton starred={starred} term={termText} onPress={toggleStar} />
        </View>
      )}
      {/* Just below the star, pointing up at it. It never blocks a touch, so the
          card and the study controls keep working while it shows. */}
      {showingStarredTooltip && (
        <Animated.View
          key={starredTooltipId}
          entering={FadeIn.duration(150)}
          exiting={FadeOut.duration(150)}
          pointerEvents="none"
          role="status"
          aria-live="polite"
          style={styles.starTooltip}
        >
          <View style={styles.starTooltipArrow} />
          <Text style={styles.starTooltipText}>{STARRED_MESSAGE}</Text>
        </Animated.View>
      )}
      {/* Editing changes the definition, so the button is on the Definition side
          only (it swaps with the text, halfway through the flip). */}
      {onEdit && !renderedShowingTerm && (
        <Pressable
          role="button"
          accessibilityLabel="Edit card"
          onPress={onEdit}
          style={({ pressed }) => [
            styles.cornerButton,
            styles.editButton,
            pressed && styles.editButtonPressed,
          ]}
        >
          {/* Same drawing as assets/images/sprint5/edit-pencil.svg */}
          <PencilIcon color={ORANGE} size={22} />
        </Pressable>
      )}
    </Animated.View>
  );
}

// Matches the Sprint 5 mockups ("Flashcard interface definition side"): a
// near-square white card with slightly rounded corners, a thin grey border and a
// soft shadow, with centered text. (Study draws the
// second card peeking out behind it.)
// The card keeps its size however long the text is, so the practice controls
// below it never get pushed off screen.
const styles = StyleSheet.create({
  container: {
    width: "100%",
    maxWidth: 480,
    aspectRatio: 345 / 330,
    borderRadius: CARD_RADIUS,
    boxShadow: "0 4px 8px 0 rgba(19, 25, 39, 0.12)",
  },
  card: {
    flex: 1,
    borderRadius: CARD_RADIUS,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    backgroundColor: WHITE,
  },
  // Grows to fill the card so short text stays centered and the whole card is
  // tappable; longer text makes it taller than the card, which then scrolls.
  scrollContent: {
    flexGrow: 1,
  },
  // The vertical padding keeps the text clear of the side label and the hint.
  face: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  // Keeps the text clear of the star or edit button.
  faceWithButton: {
    paddingTop: 56,
  },
  pressed: {
    opacity: 0.7,
  },
  // "TERM" / "DEFINITION" in the top-left corner (Sprint 3 mockup).
  sideLabel: {
    position: "absolute",
    top: 20,
    left: 22,
    color: "#8B909A",
    fontFamily: "Inter_500Medium",
    fontSize: 10,
    lineHeight: 12,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  hint: {
    position: "absolute",
    bottom: 18,
    left: 0,
    right: 0,
    color: "#8B909A",
    textAlign: "center",
    fontFamily: "Inter_500Medium",
    fontSize: 10,
    lineHeight: 12,
  },
  // The star (Term side) or edit button (Definition side), top-right.
  cornerButton: {
    position: "absolute",
    top: 10,
    right: 10,
  },
  // "You just starred a card! ⭐": a dark bubble under the star. Its arrow sits
  // under the star's center (the star is 36 wide, 10 from the right edge).
  starTooltip: {
    position: "absolute",
    top: 54,
    right: 2,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: TEXT_BLACK,
    boxShadow: "0 4px 12px 0 rgba(19, 25, 39, 0.2)",
  },
  starTooltipArrow: {
    position: "absolute",
    top: -5,
    right: 21, // centered under the star: 10 + 18 - 2 - 5
    width: 10,
    height: 10,
    backgroundColor: TEXT_BLACK,
    transform: [{ rotate: "45deg" }],
  },
  starTooltipText: {
    color: WHITE,
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    lineHeight: 16,
  },
  // Orange pencil in a thin orange box (mockups).
  editButton: {
    marginTop: 2,
    marginRight: 2,
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: ORANGE,
    backgroundColor: WHITE,
  },
  editButtonPressed: {
    backgroundColor: ORANGE_100,
  },
  text: {
    color: TEXT_BLACK,
    fontFamily: "Inter_400Regular",
    lineHeight: 24,
    fontSize: 16,
    textAlign: "center",
  },
});
