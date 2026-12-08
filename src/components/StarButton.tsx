import { ORANGE } from "@/constants/theme";
import { Pressable, StyleSheet } from "react-native";
import Svg, { Path } from "react-native-svg";

type StarButtonProps = {
  starred: boolean;
  onPress: () => void;
  // The term, so screen readers say which card the star belongs to.
  term: string;
  disabled?: boolean;
  // Draws a white rounded box behind the star, for use on top of a card.
  boxed?: boolean;
};

// Five-point star with rounded points in a 24×24 box (assets/images/sprint5/star.svg).
const STAR_PATH =
  "M8.58737 8.23597L11.1849 3.00376C11.5183 2.33208 12.4817 2.33208 12.8151 3.00376L15.4126 8.23597L21.2215 9.08017C21.9668 9.18848 22.2638 10.0994 21.7243 10.6219L17.5217 14.6918L18.5135 20.4414C18.6409 21.1798 17.8614 21.7428 17.1945 21.3941L12 18.678L6.80547 21.3941C6.1386 21.7428 5.35909 21.1798 5.48645 20.4414L6.47825 14.6918L2.27575 10.6219C1.73617 10.0994 2.03322 9.18848 2.77852 9.08017L8.58737 8.23597Z";

// Outline when not starred, filled orange when starred. Drawn with SVG so the
// filled and outline stars look the same on iOS, Android and web.
export default function StarButton({ starred, onPress, term, disabled, boxed }: StarButtonProps) {
  return (
    <Pressable
      role="button"
      aria-pressed={starred}
      accessibilityLabel={starred ? `Unstar ${term}` : `Star ${term}`}
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      style={({ pressed }) => [
        styles.button,
        boxed && styles.boxed,
        pressed && styles.pressed,
      ]}
    >
      <Svg width={24} height={24} viewBox="0 0 24 24">
        <Path
          d={STAR_PATH}
          fill={starred ? ORANGE : "none"}
          stroke={ORANGE}
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
  },
  // Same box as the card's edit button.
  boxed: {
    borderWidth: 1,
    borderColor: "#000",
    backgroundColor: "#FFFFFF",
  },
  pressed: {
    opacity: 0.6,
  },
});
