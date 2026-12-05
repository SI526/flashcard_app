import { ChevronDownIcon, ChevronUpIcon, HighFiveIcon } from "@/components/Icons";
import { ORANGE, WHITE } from "@/constants/theme";
import { sendHighFive, type StudyingHopper, useStudyingHoppers } from "@/hooks/useFeed";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

// The Feed on the study screen: a button under the study buttons that opens a
// panel of the other people studying right now. Tapping someone's avatar sends
// them a high five. The panel slides over the study screen, so the card and
// progress underneath stay exactly as they were (and stay visible, with no
// blur); the up arrow (or tapping outside) slides it back down. (With Reduce
// Motion on, it opens and closes instantly.)

const SURFACE_ACCENT = "#FFF5EB";
const AVATAR_COLOR = "#DCD3FF"; // light purple
const AVATAR_TEXT = "#4B2E9E"; // dark purple, readable on the light purple
const ACTIVE_GREEN = "#43B75D"; // Green-500
const OPEN_TIMING = { duration: 300, easing: Easing.out(Easing.cubic) };
const CLOSE_TIMING = { duration: 220, easing: Easing.in(Easing.cubic) };
// How long "High five sent!" (or why it wasn't) stays under the avatars.
const STATUS_MS = 2500;
const OVERHANG_LEFT = 3;
const OVERHANG_RIGHT = 4;
const OVERHANG_BOTTOM = 1;
const BORDER = 1.5;
const PAD = 24 - BORDER;
const PAD_BOTTOM = 48 - BORDER;

// Up to two letters: the first letter, plus the next capital letter (or the
// first letter after an underscore or number).
function initials(username: string) {
  const letters = username.replace(/[^A-Za-z]/g, "");
  if (letters === "") return username.slice(0, 1).toUpperCase();
  const second =
    username.match(/[a-z][A-Z]/)?.[0][1] ?? username.match(/[_\d]([A-Za-z])/)?.[1] ?? "";
  return (letters[0] + second).toUpperCase();
}

// "The Feed ⌄": the button under the study buttons that opens The Feed.
// `onOpen` gets how far down the screen the button's top is, so the panel can
// cover it.
export function FeedBar({ onOpen }: { onOpen: (buttonTop: number) => void }) {
  const buttonRef = useRef<View>(null);
  return (
    <View style={styles.buttonArea}>
      <Pressable
        ref={buttonRef}
        role="button"
        accessibilityLabel="Open The Feed"
        accessibilityHint="See who else is studying and send a high five"
        onPress={() => {
          const button = buttonRef.current;
          if (!button) return onOpen(0);
          button.measureInWindow((_x, y) => onOpen(y));
        }}
        style={({ pressed }) => [styles.feedButton, pressed && styles.pressed]}
      >
        <Text style={styles.feedButtonText}>The Feed</Text>
        <ChevronDownIcon color={ORANGE} />
      </Pressable>
    </View>
  );
}

// The open panel. Stays on screen while it slides down; `visible` false is
// what hides it. `coverFrom` is The Feed button's top: the panel is always at
// least tall enough to reach it, so the button is hidden underneath.
export function FeedPanel({
  visible,
  coverFrom,
  onClose,
}: {
  visible: boolean;
  coverFrom: number | null;
  onClose: () => void;
}) {
  const { height: screenHeight } = useWindowDimensions();
  const { hoppers, loaded } = useStudyingHoppers(visible);
  const minHeight =
    coverFrom !== null && coverFrom > 0 ? screenHeight - coverFrom + OVERHANG_BOTTOM : 0;
  // Still showing while sliding down after `visible` turns false.
  const [shown, setShown] = useState(visible);
  if (visible && !shown) setShown(true);

  const progress = useSharedValue(0);
  const sheetHeight = useSharedValue(400);

  useEffect(() => {
    if (visible) {
      progress.set(withTiming(1, OPEN_TIMING));
    } else {
      progress.set(
        withTiming(0, CLOSE_TIMING, (finished) => {
          if (finished) scheduleOnRN(setShown, false);
        }),
      );
    }
  }, [visible, progress]);

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.get()) * sheetHeight.get() }],
  }));

  if (!shown) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={visible ? "auto" : "none"}>
      {/* The study screen behind stays as it is (no blur); tapping it closes The Feed */}
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={onClose}
        accessibilityLabel="Close The Feed"
      />

      <Animated.View
        style={[styles.sheetSlide, sheetStyle]}
        onLayout={(e) => sheetHeight.set(e.nativeEvent.layout.height)}
      >
        <View
          style={[styles.sheet, { minHeight }]}
          role="dialog"
          aria-label="The Feed"
        >
          {/* Title and caption on the left, the up arrow in the corner */}
          <View style={styles.headerRow}>
            <View style={styles.headerText}>
              <Text role="heading" style={styles.title}>
                The Feed
              </Text>
              <Text style={styles.subtitle}>Click on an avatar to send a high five!</Text>
            </View>
            <Pressable
              role="button"
              accessibilityLabel="Close The Feed"
              onPress={onClose}
              hitSlop={12}
              style={({ pressed }) => pressed && styles.pressed}
            >
              <ChevronUpIcon color={ORANGE} />
            </Pressable>
          </View>
          <FeedList hoppers={hoppers} loaded={loaded} />
        </View>
      </Animated.View>
    </View>
  );
}

// The row of avatars (or why there are none), and whether the last high five
// was sent.
function FeedList({ hoppers, loaded }: { hoppers: StudyingHopper[]; loaded: boolean }) {
  // A new object each time, so a second high five restarts the timer.
  // `sent` shows the hand icon after the text.
  const [status, setStatus] = useState<{ text: string; sent: boolean } | null>(null);
  const [sending, setSending] = useState<string | null>(null);

  useEffect(() => {
    if (status === null) return;
    const timeout = setTimeout(() => setStatus(null), STATUS_MS);
    return () => clearTimeout(timeout);
  }, [status]);

  async function highFive(hopper: StudyingHopper) {
    if (sending !== null) return;
    setSending(hopper.id);
    const error = await sendHighFive(hopper.id, hopper.username);
    setSending(null);
    setStatus(
      error === null
        ? { text: `High five sent to ${hopper.username}!`, sent: true }
        : { text: error, sent: false },
    );
  }

  if (!loaded) {
    return (
      <View style={styles.listPlaceholder}>
        <ActivityIndicator color={ORANGE} accessibilityLabel="Loading The Feed" />
      </View>
    );
  }

  if (hoppers.length === 0) {
    return (
      <View style={styles.listPlaceholder}>
        <Text style={styles.emptyText}>No other users are studying right now.</Text>
      </View>
    );
  }

  return (
    <View style={styles.listArea}>
      {/* Scrolls sideways; runs to the screen's edges */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.avatarScroll}
        contentContainerStyle={styles.avatarRow}
      >
        {hoppers.map((hopper) => (
          <Pressable
            key={hopper.id}
            role="button"
            accessibilityLabel={`Send a high five to ${hopper.username}`}
            accessibilityHint="Studying now"
            onPress={() => highFive(hopper)}
            disabled={sending !== null}
            style={({ pressed }) => [styles.avatar, pressed && styles.avatarPressed]}
          >
            <Text style={styles.avatarText} aria-hidden>
              {initials(hopper.username)}
            </Text>
            {/* Green dot: studying now */}
            <View style={styles.activeDot} />
          </Pressable>
        ))}
      </ScrollView>
      <View role="status" aria-live="polite" style={styles.statusRow}>
        <Text style={styles.statusText}>{status?.text ?? ""}</Text>
        {status?.sent && <HighFiveIcon color={ORANGE} size={16} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // ─── Button ───
  // Under the study buttons: width 345 → full width inside the page's 24px
  // sides; column, centered, gap 10
  buttonArea: {
    alignSelf: "stretch",
    flexDirection: "column",
    alignItems: "center",
    gap: 10,
  },
  // Height 32: padding 8px 12px, less the 1.5 border, around the 24 arrow
  // (grows instead of cutting text off)
  feedButton: {
    flexDirection: "row",
    minHeight: 32,
    paddingVertical: 2.5,
    paddingHorizontal: 10.5,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 8, // radius-xs
    borderWidth: 1.5,
    borderColor: ORANGE, // Primary-500
    backgroundColor: SURFACE_ACCENT,
  },
  // "The Feed" (Button Font/Small), with 8 on each side like the tag chips
  feedButtonText: {
    paddingHorizontal: 8,
    color: ORANGE, // text-accent
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 12,
    lineHeight: 16,
  },
  pressed: {
    opacity: 0.8,
  },
  // ─── Panel ───
  sheetSlide: {
    position: "absolute",
    left: -OVERHANG_LEFT,
    right: -OVERHANG_RIGHT,
    bottom: -OVERHANG_BOTTOM,
  },
  // Padding 24 24 48 24, column, gap 12, rounded top corners 24, orange border
  sheet: {
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 12,
    paddingTop: PAD,
    paddingHorizontal: PAD,
    paddingBottom: PAD_BOTTOM,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: BORDER,
    borderColor: ORANGE, // Primary-500
    backgroundColor: SURFACE_ACCENT,
  },
  headerRow: {
    alignSelf: "stretch",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerText: {
    flex: 1,
    alignItems: "flex-start",
  },
  // "The Feed" (Text Font/S1. Subtitle)
  title: {
    color: ORANGE, // text-accent
    fontFamily: "Inter_600SemiBold",
    fontSize: 18,
    lineHeight: 28,
  },
  // "Click on an avatar to send a high five!" (Text Font/C1. Caption)
  subtitle: {
    color: ORANGE, // text-accent
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    lineHeight: 16,
  },
  // Keeps the panel the same height while loading or empty (the avatar row's 64)
  listPlaceholder: {
    alignSelf: "stretch",
    minHeight: 64,
    justifyContent: "center",
  },
  emptyText: {
    color: ORANGE,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  listArea: {
    alignSelf: "stretch",
    gap: 8,
  },
  // Out to the panel's edges, so avatars scroll off the side
  avatarScroll: {
    marginHorizontal: -PAD,
  },
  // Avatars in a row, 12 apart (4 above and below leaves room for the green dot)
  avatarRow: {
    alignItems: "center",
    gap: 12,
    paddingHorizontal: PAD,
    paddingVertical: 4,
  },
  // 56px circle
  avatar: {
    width: 56,
    height: 56,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 56,
    backgroundColor: AVATAR_COLOR,
  },
  avatarPressed: {
    opacity: 0.7,
    transform: [{ scale: 0.95 }],
  },
  avatarText: {
    color: AVATAR_TEXT,
    fontFamily: "Inter_600SemiBold",
    fontSize: 20,
    lineHeight: 24,
  },
  // 16px green dot with a 2.5px white ring, on the avatar's bottom-right edge
  activeDot: {
    position: "absolute",
    right: -1,
    bottom: -1,
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2.5,
    borderColor: WHITE,
    backgroundColor: ACTIVE_GREEN,
  },
  // The message and, after a high five is sent, the hand icon
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  // Room for one line, so the panel doesn't jump when it appears
  statusText: {
    flexShrink: 1, // wraps instead of pushing the icon off the edge
    minHeight: 16,
    color: ORANGE,
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    lineHeight: 16,
  },
});
