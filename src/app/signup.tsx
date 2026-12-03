import PageBackground from "@/components/PageBackground";
import { ERROR_RED, ORANGE, ORANGE_100, TEXT_BLACK, TEXT_GREY, WHITE } from "@/constants/theme";
import { EyeIcon, EyeOffIcon } from "@/components/Icons";
import { DUPLICATE_EMAIL_MESSAGE, useAuth } from "@/store/auth";
import { Redirect, router, useLocalSearchParams } from "expo-router";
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


// Validation rules, checked as the user types. Each returns the error text to show,
// or "" if the value is fine (or still empty, so we don't scold before they type).

// Something@something.something, with no spaces.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getEmailFormatError(email: string) {
  if (email === "" || EMAIL_PATTERN.test(email)) return "";
  return "Enter a valid email, like name@example.com.";
}

// Password standard: at least 8 characters, with at least one letter and one number.
function getPasswordFormatError(password: string) {
  if (password === "") return "";
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return "Password must include at least one letter and one number.";
  }
  return "";
}

export default function Signup({}) {
  // The username picked on the Create your username page, just before this one.
  const { username } = useLocalSearchParams<{ username?: string }>();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [emailTaken, setEmailTaken] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // The box being typed in gets the orange "editing" border.
  const [focused, setFocused] = useState<"name" | "email" | "password" | null>(null);
  const auth = useAuth();

  // Recalculated on every keystroke, so errors appear and disappear as the user types.
  const emailFormatError = getEmailFormatError(email);
  const passwordFormatError = getPasswordFormatError(password);
  // Supabase's message (e.g. email taken) wins; otherwise show the format check.
  const emailMessage = emailError !== "" ? emailError : emailFormatError;
  const passwordMessage = passwordError !== "" ? passwordError : passwordFormatError;
  // The button only works once both fields are filled in and valid (and not already submitting).
  const canSubmit =
    email !== "" &&
    password !== "" &&
    emailFormatError === "" &&
    passwordFormatError === "" &&
    !isSubmitting;

  function handleErrors() {
    let isValid = true;

    setEmailTaken(false);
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

  async function createAccount() {
    if (!handleErrors()) {
      return;
    }
    // Create the account with Supabase. The button is disabled while this runs,
    // so tapping it again can't send a second sign-up.
    setIsSubmitting(true);
    const message = await auth.signUp(name, email, password, username ?? "");
    setIsSubmitting(false); // always re-enable, whether it worked or not

    if (message === DUPLICATE_EMAIL_MESSAGE) {
      // The email already has an account: show it under the email field, with a Log in link.
      setEmailError(message);
      setEmailTaken(true);
      return;
    }
    if (message !== null) {
      setPasswordError(message);
    }
    // On success there's nothing to do here: email confirmation is off, so they're
    // logged in right away and Stack.Protected moves them into the app.
  }

  // Opened without a username (e.g. an old link): pick one first.
  if (!username) return <Redirect href="/createusername" />;

  return (
    <PageBackground>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.text}>Let&apos;s get started</Text>
        <Text style={styles.pageTitle}>Create your account</Text>
        <Text style={styles.briefText}>
          Save your decks, study anywhere, and keep your progress in sync.
        </Text>
        <View style={styles.fields}>
          <View style={styles.field}>
            <Text style={styles.label}>Full name</Text>
            <TextInput
              placeholder="Enter your full name"
              placeholderTextColor="#6D717F"
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              autoComplete="name"
              onFocus={() => setFocused("name")}
              onBlur={() => setFocused(null)}
              style={[styles.input, focused === "name" && styles.inputFocused]}
            />
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>Email address</Text>
            <TextInput
              placeholder="you@example.com"
              placeholderTextColor="#6D717F"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                // A changed email might not be taken anymore, so clear the old Supabase message.
                setEmailError("");
                setEmailTaken(false);
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              onFocus={() => setFocused("email")}
              onBlur={() => setFocused(null)}
              style={[styles.input, focused === "email" && styles.inputFocused]}
            />
            {emailMessage !== "" && <Text style={styles.errorText}>{emailMessage}</Text>}
            {emailTaken && (
              <Pressable onPress={() => router.replace("/login")}>
                <Text style={styles.loginLink}>Log in with this email</Text>
              </Pressable>
            )}
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>Password</Text>
            <View style={styles.passwordRow}>
              <TextInput
                placeholder="Enter your password"
                placeholderTextColor="#6D717F"
                value={password}
                onChangeText={(text) => {
                  setPassword(text);
                  setPasswordError(""); // clear the old Supabase message once they edit
                }}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoComplete="off" // "new-password" makes iOS cover the field with a "Strong Password" suggestion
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
            {passwordMessage !== "" && <Text style={styles.errorText}>{passwordMessage}</Text>}
          </View>
        </View>
        <Text style={styles.policyText}>
          By creating an account, you agree to our{" "}
          <Text style={styles.policyLink}>Terms</Text> and{" "}
          <Text style={styles.policyLink}>Privacy Policy</Text>.
        </Text>
        <Pressable
          style={[
            styles.createAccountButton,
            // Faded when the form isn't ready; dark brown (not faded) while creating the account.
            !canSubmit && !isSubmitting && styles.buttonDisabled,
            isSubmitting && styles.createAccountButtonLoading,
          ]}
          onPress={createAccount}
          disabled={!canSubmit}
        >
          {isSubmitting && <ActivityIndicator color={WHITE} />}
          <Text style={[styles.createAccountText, isSubmitting && styles.createAccountTextLoading]}>
            {isSubmitting ? "Creating your account…" : "Create an Account"}
          </Text>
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

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    paddingVertical: 84, // every login / sign-up page: 84 top and bottom, 24 on the sides
    paddingHorizontal: 24,
  },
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
    color: "#6B6B6B",
    fontSize: 15,
    lineHeight: 22,
    marginTop: 12,
    marginBottom: 32,
  },
  fields: {
    alignSelf: "stretch",
    alignItems: "flex-start",
    gap: 16,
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
  errorText: {
    color: ERROR_RED,
    fontSize: 12,
  },
  policyText: {
    marginTop: 12,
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
  loginLink: {
    color: ORANGE,
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
    marginTop: 6,
  },
  appTitle: {
    color: ORANGE,
    fontSize: 44,
    lineHeight: 54,
    fontWeight: "500",
    textAlign: "center",
    marginBottom: 180,
  },
  loginButton: {
    alignItems: "center",
    paddingVertical: 15,
    borderRadius: 10,
    backgroundColor: ORANGE,
    boxShadow: "0 6px 16px rgba(201, 76, 0, 0.25)",
  },
  loginText: {
    color: WHITE,
    fontSize: 15,
    fontWeight: "700",
  },
  buttonDisabled: {
    opacity: 0.5, // faded while the account is being created
  },
  createAccountButton: {
    flexDirection: "row", // spinner and text side by side
    justifyContent: "center",
    gap: 8,
    alignItems: "center",
    paddingVertical: 15,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: ORANGE,
    backgroundColor: WHITE,
    marginTop: 36,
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
  createAccountButtonLoading: {
    borderColor: "#652A06",
    backgroundColor: "#652A06",
  },
  createAccountTextLoading: {
    color: WHITE,
  },
  createAccountText: {
    color: ORANGE,
    fontSize: 15,
    fontWeight: "700",
  },
});
