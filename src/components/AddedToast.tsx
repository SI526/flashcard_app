import { CheckCircleIcon } from "@/components/Icons";
import { GREEN_800 } from "@/constants/theme";
import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";

// How long the toast stays up.
const SHOW_MS = 2500;

// Green success pill near the bottom of the screen: "Added to Library" after a
// Community set is added, "12 cards were imported" after Import Study Deck.
// Hides itself after a moment. `message` null = hidden. Put it outside the
// page's ScrollView so it stays put while the page scrolls.
export default function AddedToast({
  message,
  onHide,
}: {
  message: string | null;
  onHide: () => void;
}) {
  useEffect(() => {
    if (message === null) return;
    const timeout = setTimeout(onHide, SHOW_MS);
    return () => clearTimeout(timeout);
  }, [message, onHide]);

  if (message === null) return null;

  return (
    <View style={styles.wrapper} pointerEvents="none">
      <View style={styles.toast} role="status">
        <CheckCircleIcon color="#1C4D27" />
        <Text style={styles.text}>{message}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Centered across the bottom of the screen, just above the tab bar
  wrapper: {
    position: "absolute",
    left: 24,
    right: 24,
    bottom: 24,
    alignItems: "center", // the pill is only as wide as its content (inline-flex)
    zIndex: 10, // always above the page content
    elevation: 10, // (Android's version of zIndex)
  },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 3000,
    backgroundColor: "#C5E9CD",
    boxShadow: "0 2px 2px 0 rgba(0, 0, 0, 0.15)",
  },
  text: {
    color: GREEN_800,
    fontFamily: "Inter_700Bold",
    fontSize: 14,
    lineHeight: 20,
  },
});
