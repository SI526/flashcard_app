import { Image } from "expo-image";
import { useEffect } from "react";
import { AccessibilityInfo, Platform, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";



const PRIMARY_400 = "#F78024";
const PRIMARY_50 = "#FFF5EB";

// Who sent it: "[name]", "[name] and [name]", or "[name] and 2 others".
function whoSent(senders: string[]) {
  const [first, ...rest] = senders;
  if (rest.length === 0) return { first, others: "" };
  if (rest.length === 1) return { first, others: rest[0] };
  return { first, others: `${rest.length} others` };
}

export default function HighFivePopup({ senders }: { senders: string[] }) {
  const { first, others } = whoSent(senders);
  const everyone = others === "" ? first : `${first} and ${others}`;

  // Screen readers say it out loud, since it appears without being tapped.
  useEffect(() => {
    if (Platform.OS !== "web") {
      AccessibilityInfo.announceForAccessibility(
        `${everyone} sent you ${senders.length === 1 ? "a high five" : "high fives"}!`,
      );
    }
  }, [everyone, senders.length]);

  return (
    // Centered across the screen, 74 up from the bottom
    <View style={styles.area} pointerEvents="none">
      <Animated.View
        entering={FadeInDown.duration(250)}
        exiting={FadeOutDown.duration(200)}
        style={styles.popup}
        role="status"
        aria-live="polite"
      >
        <Image
          source={require("@/assets/images/mascot-standing.png")}
          style={styles.mascot}
          contentFit="cover"
          accessibilityIgnoresInvertColors
          aria-hidden
        />
        <Text style={styles.text} numberOfLines={2}>
          <Text style={styles.sender}>{first}</Text>
          {others !== "" && (
            <>
              {" and "}
              {/* A second name is bold too; "2 others" isn't */}
              {senders.length === 2 ? <Text style={styles.sender}>{others}</Text> : others}
            </>
          )}{" "}
          high fived!
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  area: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 74,
    alignItems: "center",
  },
  // Padding 8px 12px, row, centered, gap 4, radius 16
  popup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: PRIMARY_400,
    boxShadow: "0 4px 4px 0 rgba(0, 0, 0, 0.25)",
  },
  // 44 × 37
  mascot: {
    width: 44,
    height: 37,
  },
  // " high fived!" (Text Font/B3. Body)
  text: {
    flexShrink: 1,
    color: PRIMARY_50,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  // The sender's username (Text Font/B4. Body, bold)
  sender: {
    fontFamily: "Inter_700Bold",
  },
});
