import PageBackground from "@/components/PageBackground";
import { EyeIcon, EyeOffIcon, LockIcon } from "@/components/Icons";
import { ERROR_RED, ORANGE, ORANGE_100, TEXT_BLACK, TEXT_GREY, WHITE } from "@/constants/theme";
import { useAuth } from "@/store/auth";
import { router } from "expo-router";
import { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

// Something@something.something, with no spaces.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login({}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  // The box being typed in gets the orange "editing" border.
  const [focused, setFocused] = useState<"email" | "password" | null>(null);
  const auth = useAuth();

  // Checked on every keystroke. No error while the field is still empty.
  const emailFormatError =
    email === "" || EMAIL_PATTERN.test(email)
      ? ""
      : "Please enter a valid email address.";
  // The button only works once both fields are filled in, the email is valid, and we're not already logging in.
  const canSubmit =
    email !== "" && password !== "" && emailFormatError === "" && !isSubmitting;

  function handleErrors() {
    let isValid = true;

    if (email === "") {
      setEmailError("Please enter your email address.");
      isValid = false;
    } else {
      setEmailError("");
    }
    if (password === "") {
      setPasswordError("Please enter your password.");
      isValid = false;
    } else {
      setPasswordError("");
    }
    return isValid;
  }

  async function logIn() {
    if (!handleErrors()) {
      return;
    }
    // check the email and password with Supabase. The button is disabled while this runs,
    // so tapping it again can't send a second login.
    setIsSubmitting(true);
    const message = await auth.logIn(email, password);
    setIsSubmitting(false); // always re-enable; the email the user typed stays filled in
    if (message !== null) {
      setPasswordError(message);
    }
  }

  return (
    <PageBackground>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.eyebrow}>Welcome back</Text>
        <Text style={styles.appTitle}>Log in to keep learning</Text>
        <Text style={styles.subtitle}>
          Your decks and study progress are right where you left them.
        </Text>

        <Text style={styles.label}>Email address</Text>
        <TextInput
          placeholder="you@example.com"
          placeholderTextColor="#6D717F"
          value={email}
          onChangeText={(text) => {
            setEmail(text);
            setPasswordError(""); // clear the old "incorrect" message once they edit
          }}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          onFocus={() => setFocused("email")}
          onBlur={() => setFocused(null)}
          style={[styles.input, focused === "email" && styles.inputFocused]}
        />
        <Text style={styles.errorText}>
          {emailError !== "" ? emailError : emailFormatError}
        </Text>

        <Text style={styles.label}>Password</Text>
        <View style={styles.passwordRow}>
          <TextInput
            placeholder="Enter your password"
            placeholderTextColor="#6D717F"
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              setPasswordError(""); // clear the old "incorrect" message once they edit
            }}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoComplete="current-password"
            onFocus={() => setFocused("password")}
            onBlur={() => setFocused(null)}
            style={[
              styles.input,
              styles.passwordInput,
              focused === "password" && styles.inputFocused,
            ]}
          />
          <Pressable
            accessibilityLabel={showPassword ? "Hide password" : "Show password"}
            onPress={() => setShowPassword(!showPassword)}
            style={styles.eyeButton}
          >
            {/* Slashed eye while the password is hidden, open eye while it's showing. */}
            {showPassword ? <EyeIcon color={TEXT_GREY} /> : <EyeOffIcon color={TEXT_GREY} />}
          </Pressable>
        </View>
        <View style={styles.passwordFooter}>
          <Text style={styles.errorText}>{passwordError}</Text>
          <Pressable onPress={() => router.push("/resetpassword")}>
            <Text style={styles.forgotText}>Forgot password?</Text>
          </Pressable>
        </View>

        <Pressable
          style={[styles.loginButton, !canSubmit && styles.buttonDisabled]}
          onPress={logIn}
          disabled={!canSubmit}
        >
          <Text style={styles.loginText}>
            {isSubmitting ? "Logging in…" : "Log in"}
          </Text>
        </Pressable>

        <View style={styles.secureNote}>
          <LockIcon color={TEXT_GREY} />
          <Text style={styles.secureText}>
            Your account is protected with secure sign-in.
          </Text>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>New to BrainHop? </Text>
          <Pressable onPress={() => router.replace("/createusername")}>
            <Text style={styles.footerLink}>Create an account</Text>
          </Pressable>
        </View>
      </ScrollView>
    </PageBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    paddingVertical: 84, // every login / sign-up page: 84 top and bottom, 24 on the sides
    paddingHorizontal: 24,
  },
  eyebrow: {
    color: ORANGE,
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    lineHeight: 16,
    textTransform: "uppercase",
  },
  appTitle: {
    alignSelf: "stretch",
    marginTop: 12,
    color: "#262422",
    fontFamily: "Inter_600SemiBold",
    fontSize: 28,
    lineHeight: 34,
  },
  subtitle: {
    alignSelf: "stretch",
    maxWidth: 312, // wraps at about the end of the title
    marginTop: 12,
    marginBottom: 32,
    color: "#777570",
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    lineHeight: 20,
  },
  label: {
    marginBottom: 8,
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
  passwordRow: {
    justifyContent: "center",
  },
  passwordInput: {
    paddingRight: 48, // 12 padding + 24 eye + 12 gap
  },
  eyeButton: {
    position: "absolute",
    right: 8, // + its 4 padding = the box's 12 padding
    padding: 4,
  },
  passwordFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  forgotText: {
    color: ORANGE,
    fontSize: 12,
    fontWeight: "700",
    marginTop: 6,
  },
  errorText: {
    flexShrink: 1,
    color: ERROR_RED,
    fontSize: 12,
    marginTop: 6,
    marginBottom: 12,
  },
  loginButton: {
    alignItems: "center",
    paddingVertical: 15,
    borderRadius: 10,
    backgroundColor: ORANGE,
    boxShadow: "0 6px 16px rgba(201, 76, 0, 0.25)",
    marginTop: 8,
  },
  loginText: {
    color: WHITE,
    fontSize: 15,
    fontWeight: "700",
  },
  buttonDisabled: {
    opacity: 0.5, // faded while fields are invalid or logging in
  },
  secureNote: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    marginTop: 18,
  },
  secureText: {
    color: "#9E9E9E",
    fontSize: 11,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 4,
    marginTop: 20,
  },
  footerText: {
    color: "#6B6B6B",
    fontSize: 13,
  },
  footerLink: {
    color: ORANGE,
    fontSize: 13,
    fontWeight: "700",
  },
});
