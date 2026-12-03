import { ORANGE } from "@/constants/theme";
import { AuthProvider, useAuth } from "@/store/auth";
import { DeckProvider } from "@/store/decks";
import { SessionProvider } from "@/store/sessions";
import { StreakProvider } from "@/store/streaks";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { Platform } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

// Keep the splash screen up until the fonts are ready, so text never flashes in the wrong font.
SplashScreen.preventAutoHideAsync();

// Web only: when moving through the page with the keyboard (Tab), the focused
// button or card gets an orange outline so you can see where you are. It doesn't
// show for mouse clicks or taps (that's what :focus-visible means).
if (Platform.OS === "web" && typeof document !== "undefined") {
  const focusStyle = document.createElement("style");
  focusStyle.textContent = `
    [tabindex]:focus-visible {
      outline: 2px solid ${ORANGE} !important;
      outline-offset: 2px;
    }
  `;
  document.head.appendChild(focusStyle);
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  if (fontsLoaded || fontError) {
    SplashScreen.hideAsync();
  }
  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <DeckProvider>
          <StreakProvider>
            <SessionProvider>
              <RootStack />
            </SessionProvider>
          </StreakProvider>
        </DeckProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}

// Logged-out users only get the welcome/login screens; logged-in users get the app.
// When `isLoggedIn` changes, Expo Router moves the user to the right side automatically.
function RootStack() {
  const { isLoggedIn, isLoading } = useAuth();
  if (isLoading) return null;

  return (
    <Stack>
      <Stack.Protected guard={isLoggedIn}>
        <Stack.Screen
          name="(tabs)"
          options={{ headerShown: false, title: "Home" }}
        />
        <Stack.Screen name="study" options={{ headerShown: false }} />
        <Stack.Screen name="complete" options={{ headerShown: false }} />
      </Stack.Protected>

      <Stack.Protected guard={!isLoggedIn}>
        <Stack.Screen name="welcome" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false }} />
        {/* Signing up: pick a username first, then name, email and password */}
        <Stack.Screen name="createusername" options={{ headerShown: false }} />
        <Stack.Screen name="signup" options={{ headerShown: false }} />
        <Stack.Screen
          name="resetpassword"
          options={{ title: "", headerShadowVisible: false }}
        />
      </Stack.Protected>
    </Stack>
  );
}
