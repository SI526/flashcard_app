import { PAGE_BACKGROUND, PAGE_GLOW } from "@/constants/theme";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

// The background for every page:
// linear-gradient(0deg, #FFE1CB 0%, rgba(255, 225, 203, 0.00) 119.4%), #FFFAF6
// Peach at the bottom, fading out upward; it ends 119.4% of the height up,
// so it's still faintly peach at the top.
export default function PageBackground({ children }: { children: ReactNode }) {
  return (
    <View style={styles.page}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
          <Defs>
            {/* From the bottom (y 100) up to 119.4% of the height (y -19.4) */}
            <LinearGradient id="pageFade" gradientUnits="userSpaceOnUse" x1="0" y1="100" x2="0" y2="-19.4">
              <Stop offset="0" stopColor={PAGE_GLOW} stopOpacity={1} />
              <Stop offset="1" stopColor={PAGE_GLOW} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="100" fill="url(#pageFade)" />
        </Svg>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: PAGE_BACKGROUND,
  },
});
