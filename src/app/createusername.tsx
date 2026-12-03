import PageBackground from "@/components/PageBackground";
import { ERROR_RED, ORANGE, ORANGE_100, TEXT_BLACK, WHITE } from "@/constants/theme";
import { checkUsername, USERNAME_PATTERN, USERNAME_RULES_MESSAGE } from "@/store/auth";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

// First step of signing up: pick the username other users will see. Once
// Supabase says it's free, the Sign-up page (name, email, password) opens with
// it, and the account is made there.
export default function CreateUsername() {
  const [username, setUsername] = useState("");
  // Supabase's answer, e.g. "That username is taken."
  const [error, setError] = useState("");
  const [isChecking, setIsChecking] = useState(false);
  // While typing, the box gets the orange "editing" border.
  const [isFocused, setIsFocused] = useState(false);

  const trimmed = username.trim();
  // Format problems show as they type (but not before they've typed anything).
  const formatError = trimmed !== "" && !USERNAME_PATTERN.test(trimmed) ? USERNAME_RULES_MESSAGE : "";
  const message = error || formatError;
  const canContinue = USERNAME_PATTERN.test(trimmed) && !isChecking;

  async function handleContinue() {
    if (!canContinue) return;
    setIsChecking(true);
    setError("");
    const problem = await checkUsername(trimmed);
    setIsChecking(false);
    if (problem !== null) {
      setError(problem);
      return;
    }
    router.push({ pathname: "/signup", params: { username: trimmed } });
  }

  return (
    <PageBackground>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.text}>Let&apos;s get started</Text>
        <Text style={styles.pageTitle}>Create your username</Text>
        <Text style={styles.briefText}>
          Save your decks, study anywhere, and keep your progress in sync.
        </Text>

        <View style={styles.field}>
          <Text style={styles.label}>Username</Text>
          <TextInput
            placeholder="Enter your username."
            placeholderTextColor="#6D717F"
            value={username}
            onChangeText={(text) => {
              setUsername(text);
              setError(""); // a new username might be free, so clear the old answer
            }}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username-new"
            returnKeyType="next"
            onSubmitEditing={handleContinue}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            style={[styles.input, isFocused && styles.inputFocused]}
          />
          {message !== "" ? (
            <Text style={styles.errorText}>{message}</Text>
          ) : (
            <Text style={styles.hint}>Your username will be visible to other users!</Text>
          )}
        </View>

        <Text style={styles.policyText}>
          By creating an account, you agree to our{" "}
          <Text style={styles.policyLink}>Terms</Text> and{" "}
          <Text style={styles.policyLink}>Privacy Policy</Text>.
        </Text>

        <Pressable
          role="button"
          style={({ pressed }) => [
            styles.continueButton,
            !canContinue && !isChecking && styles.buttonDisabled,
            pressed && styles.pressed,
          ]}
          onPress={handleContinue}
          disabled={!canContinue}
        >
          {isChecking && <ActivityIndicator color={WHITE} />}
          <Text style={styles.continueText}>{isChecking ? "Checking…" : "Continue"}</Text>
        </Pressable>

        <View style={styles.signInRow}>
          <Text style={styles.signInText}>Already have an account?</Text>
          <Pressable onPress={() => router.replace("/login")}>
            <Text style={styles.signInLink}>Sign in</Text>
          </Pressable>
        </View>
      </ScrollView>
    </PageBackground>
  );
}

// Same header and footer as the Sign-up page.
const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    paddingVertical: 84, // every login / sign-up page: 84 top and bottom, 24 on the sides
    paddingHorizontal: 24,
  },
  // "LET'S GET STARTED"
  text: {
    alignSelf: "stretch",
    color: ORANGE,
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    lineHeight: 16,
    textTransform: "uppercase",
  },
  pageTitle: {
    marginTop: 12,
    color: "#262422",
    fontFamily: "Inter_600SemiBold",
    fontSize: 28,
    lineHeight: 34,
  },
  briefText: {
    marginTop: 12,
    marginBottom: 32,
    color: "#6B6B6B",
    fontSize: 15,
    lineHeight: 22,
  },
  field: {
    alignSelf: "stretch",
    gap: 8,
  },
  label: {
    color: TEXT_BLACK,
    fontFamily: "Inter_500Medium",
    fontSize: 16,
    lineHeight: 24,
  },
  input: {
    // Layout: padding 12 → height = 24 (line) + 12 + 12 + 1.5 + 1.5 (border)
    height: 51,
    paddingHorizontal: 12,
    paddingVertical: 0, // the height centers the text (top/bottom padding on a TextInput pushes it off-center on iOS)
    alignSelf: "stretch",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ORANGE_100,
    backgroundColor: WHITE,
    // Typography (Text Font/B1. Body): typed text black, placeholder grey (placeholderTextColor)
    color: TEXT_BLACK,
    fontFamily: "Inter_400Regular",
    fontSize: 16,
  },
  // While typing: orange border, white fill (same padding, radius and width)
  inputFocused: {
    borderColor: ORANGE,
    backgroundColor: WHITE,
  },
  // "Your username will be visible to other users!"
  hint: {
    color: "#6D717F",
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  errorText: {
    color: ERROR_RED,
    fontSize: 12,
  },
  policyText: {
    marginTop: 16,
    color: "#777570",
    textAlign: "center",
    fontFamily: "Inter_400Regular",
    fontSize: 10,
    lineHeight: 12,
  },
  policyLink: {
    color: ORANGE,
    fontFamily: "Inter_600SemiBold",
    fontSize: 10,
    lineHeight: 12,
  },
  // Filled orange button with a soft orange shadow
  continueButton: {
    flexDirection: "row", // spinner and text side by side
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    marginTop: 36,
    paddingVertical: 15,
    borderRadius: 12,
    backgroundColor: ORANGE,
    boxShadow: "0 8px 18px 0 rgba(204, 77, 0, 0.16)",
  },
  continueText: {
    color: WHITE,
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 20,
  },
  buttonDisabled: {
    opacity: 0.5, // faded until the username looks right
  },
  pressed: {
    opacity: 0.8,
  },
  signInRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignSelf: "stretch",
    gap: 4,
    marginTop: 16,
  },
  signInText: {
    color: "#777570",
    textAlign: "center",
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    lineHeight: 16,
  },
  signInLink: {
    color: ORANGE,
    textAlign: "center",
    fontFamily: "Inter_700Bold",
    fontSize: 12,
    lineHeight: 16,
  },
});
