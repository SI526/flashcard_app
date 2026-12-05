import { Image } from "expo-image";
import { useEffect } from "react";
import {
  AccessibilityInfo,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

type CelebrationToastProps = {
  message: string;
  // When given, the toast can be swiped away to close it: sideways (with a
  // "Swipe to dismiss" hint), or up when `swipeUp` is set (no hint).
  onDismiss?: () => void;
  swipeUp?: boolean;
  // Smaller mascot and padding, to fit over Study's progress area (the
  // "10 cards done!" milestones) without covering the flashcard.
  compact?: boolean;
};

// How far (px) the toast must be dragged sideways, or up, to close it.
const DISMISS_DISTANCE = 70;
const SWIPE_UP_DISTANCE = 30;
const CONFETTI_MS = 1350;
const HOP_MS = 700;

// Confetti strips: horizontal position (% of the toast) and color, plus where in
// the fall each one starts so they don't all drop together. From the prototype.
const CONFETTI = [
  { left: 10, color: "#D93E39", offset: 0 },
  { left: 19, color: "#F2B84B", offset: 0.75 },
  { left: 29, color: "#3DA755", offset: 0.2 },
  { left: 38, color: "#7D5BD6", offset: 1 },
  { left: 47, color: "#E87F8A", offset: 0.45 },
  { left: 57, color: "#C45100", offset: 1.15 },
  { left: 66, color: "#4B8FC8", offset: 0.6 },
  { left: 76, color: "#F2B84B", offset: 0.1 },
  { left: 87, color: "#3DA755", offset: 0.9 },
  { left: 94, color: "#D93E39", offset: 0.35 },
  { left: 4, color: "#7D5BD6", offset: 1.25 },
  { left: 34, color: "#4B8FC8", offset: 0.55 },
  { left: 62, color: "#E87F8A", offset: 0.85 },
  { left: 82, color: "#C45100", offset: 1.3 },
].map((piece) => ({ ...piece, offset: (piece.offset * 1000) / CONFETTI_MS }));

// A white card with the brain mascot hopping and confetti falling behind it.
// With reduced motion on, the mascot stays still and the confetti rests at the
// bottom of the toast.
export default function CelebrationToast({
  message,
  onDismiss,
  swipeUp = false,
  compact = false,
}: CelebrationToastProps) {
  const reduceMotion = useReducedMotion();
  const shown = useSharedValue(reduceMotion ? 1 : 0);
  const hop = useSharedValue(0);
  const fall = useSharedValue(0);
  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);

  useEffect(() => {
    if (Platform.OS !== "web")
      AccessibilityInfo.announceForAccessibility(message);
  }, [message]);

  useEffect(() => {
    if (reduceMotion) return;
    shown.set(
      withTiming(1, { duration: 260, easing: Easing.out(Easing.ease) }),
    );
    hop.set(
      withRepeat(
        withTiming(1, {
          duration: HOP_MS / 2,
          easing: Easing.inOut(Easing.ease),
        }),
        -1,
        true,
      ),
    );
    fall.set(
      withRepeat(
        withTiming(1, { duration: CONFETTI_MS, easing: Easing.linear }),
        -1,
      ),
    );
  }, [reduceMotion, shown, hop, fall]);

  // Swipe up to close (milestones): it follows the finger up only, then slides
  // away; a short swipe springs back.
  const panUp = Gesture.Pan()
    .enabled(onDismiss !== undefined && swipeUp)
    .activeOffsetY([-10, 10])
    .failOffsetX([-20, 20])
    .onUpdate((e) => {
      dragY.set(Math.min(0, e.translationY));
    })
    .onEnd((e) => {
      if (e.translationY > -SWIPE_UP_DISTANCE || !onDismiss) {
        dragY.set(withSpring(0));
        return;
      }
      dragY.set(
        withTiming(-160, { duration: 180 }, () => {
          scheduleOnRN(onDismiss);
        }),
      );
    });

  const pan = Gesture.Pan()
    .enabled(onDismiss !== undefined && !swipeUp)
    .activeOffsetX([-10, 10])
    .failOffsetY([-15, 15])
    .onUpdate((e) => {
      dragX.set(e.translationX);
    })
    .onEnd((e) => {
      if (Math.abs(e.translationX) < DISMISS_DISTANCE || !onDismiss) {
        dragX.set(withSpring(0));
        return;
      }
      const direction = e.translationX > 0 ? 1 : -1;
      dragX.set(
        withTiming(direction * 500, { duration: 200 }, () => {
          scheduleOnRN(onDismiss);
        }),
      );
    });

  const toastStyle = useAnimatedStyle(() => ({
    opacity:
      shown.get() *
      interpolate(Math.abs(dragX.get()), [0, 300], [1, 0], "clamp") *
      interpolate(-dragY.get(), [0, 120], [1, 0], "clamp"),
    transform: [
      { translateX: dragX.get() },
      { translateY: (1 - shown.get()) * -10 + dragY.get() },
      { scale: 0.96 + shown.get() * 0.04 },
    ],
  }));

  const mascotStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: hop.get() * -7 },
      { rotate: `${-2 + hop.get() * 4}deg` },
    ],
  }));

  return (
    <GestureDetector gesture={swipeUp ? panUp : pan}>
      <Animated.View
        role="status"
        aria-live="polite"
        accessibilityActions={
          onDismiss
            ? [{ name: "escape" }, { name: "activate", label: "Dismiss" }]
            : undefined
        }
        onAccessibilityAction={onDismiss}
        style={[styles.toast, compact && styles.toastCompact, toastStyle]}
      >
        <View style={styles.confetti} aria-hidden pointerEvents="none">
          {CONFETTI.map((piece, index) => (
            <ConfettiPiece
              key={index}
              piece={piece}
              fall={fall}
              still={reduceMotion}
            />
          ))}
        </View>
        <Animated.View style={mascotStyle}>
          <Image
            source={require("@/assets/images/mascot.png")}
            style={[styles.mascot, compact && styles.mascotCompact]}
            contentFit="contain"
            accessibilityIgnoresInvertColors
          />
        </Animated.View>
        <View style={styles.copy}>
          <Text style={styles.message}>{message}</Text>
          {onDismiss && !swipeUp && (
            <Text style={styles.dismissHint}>Swipe to dismiss</Text>
          )}
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

function ConfettiPiece({
  piece,
  fall,
  still,
}: {
  piece: (typeof CONFETTI)[number];
  fall: SharedValue<number>;
  still: boolean;
}) {
  const style = useAnimatedStyle(() => {
    if (still) {
      return { bottom: 8, opacity: 0.55, transform: [{ rotate: "22deg" }] };
    }
    const p = (fall.get() + piece.offset) % 1;
    const eased = p * p; // speeds up as it falls
    return {
      top: -12,
      opacity: interpolate(p, [0, 0.12, 1], [0, 1, 0]),
      transform: [
        { translateY: -8 + eased * 146 },
        { rotate: `${eased * 270}deg` },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        styles.piece,
        { left: `${piece.left}%`, backgroundColor: piece.color },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  toast: {
    width: "100%",
    maxWidth: 420,
    minHeight: 112,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 12,
    paddingLeft: 12,
    paddingRight: 22,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#F2C99F",
    backgroundColor: "rgba(255, 255, 255, 0.97)",
    boxShadow: "0 12px 34px rgba(105, 47, 8, 0.15)",
  },
  toastCompact: {
    minHeight: 0,
    gap: 10,
    paddingVertical: 8,
    paddingLeft: 10,
    paddingRight: 16,
    borderRadius: 18,
  },
  // Clipped to the toast's rounded shape, so the confetti stays inside it.
  confetti: {
    ...StyleSheet.absoluteFill,
    overflow: "hidden",
    borderRadius: 22,
  },
  piece: {
    position: "absolute",
    width: 7,
    height: 13,
    borderRadius: 2,
  },
  mascot: {
    width: 88,
    height: 88,
  },
  mascotCompact: {
    width: 60,
    height: 60,
  },
  copy: {
    flex: 1,
  },
  message: {
    color: "#131927",
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 20,
  },
  dismissHint: {
    marginTop: 5,
    color: "#8B5540",
    fontFamily: "Inter_400Regular",
    fontSize: 10,
    lineHeight: 12,
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
});
