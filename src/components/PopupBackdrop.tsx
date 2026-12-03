import { BlurView } from "expo-blur";
import { StyleSheet, View } from "react-native";

// The blurred, darkened page behind a popup, the same everywhere:
// background: rgba(20, 17, 15, 0.48); backdrop-filter: blur(2px).
// Put it first inside the popup's full-screen container (it fills that container).
export default function PopupBackdrop() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* intensity 10 is Figma's blur(2px) */}
      <BlurView intensity={10} tint="dark" style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, styles.dim]} />
    </View>
  );
}

const styles = StyleSheet.create({
  dim: {
    backgroundColor: "rgba(20, 17, 15, 0.48)",
  },
});
