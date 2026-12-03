import PageBackground from "@/components/PageBackground";
import { ORANGE, WHITE } from "@/constants/theme";
import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";


export default function Welcome({}) {
    return (
      // Figma: linear-gradient(0deg, #FFE1CB 0%, rgba(255, 225, 203, 0.00) 119.4%), #FFFAF6
      <PageBackground variant="linear">
          <ScrollView contentContainerStyle={styles.container}>
          <Text style={styles.appTitle}>Welcome to{"\n"}BrainHop</Text>
          <Pressable style={styles.loginButton} onPress={() => router.push("/login")}>
              <Text style={styles.loginText}>Login</Text>
          </Pressable>
          <Pressable style={styles.createAccountButton} onPress={() => router.push("/createusername")}>
              <Text style={styles.createAccountText}>Create an Account</Text>
          </Pressable>
          </ScrollView>
      </PageBackground>
    );
}

const styles = StyleSheet.create({
  container: {
    // Layout (width 393 / height 852 come from the screen)
    flexGrow: 1,
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 84, // every login / sign-up page: 84 top and bottom, 24 on the sides
    paddingHorizontal: 24,
  },
  appTitle: {
    marginBottom: 60, // space between the title and Login
    color: ORANGE,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 48,
    lineHeight: 58,
  },
  loginButton: {
    height: 48,
    paddingHorizontal: 20,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "stretch", // full width, since the page centers its children
    borderRadius: 12,
    backgroundColor: ORANGE,
    boxShadow: "0 8px 18px 0 rgba(204, 77, 0, 0.16)",
  },
  loginText: {
    color: WHITE,
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 20,
  },
  createAccountButton: {
    minHeight: 48,
    paddingVertical: 12.5, // 14 minus the 1.5 border (React Native counts borders in the height)
    paddingHorizontal: 20,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "stretch",
    marginTop: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ORANGE,
    // no fill: the page background shows through
    boxShadow: "0 8px 18px 0 rgba(204, 77, 0, 0.16)",
  },
  createAccountText: {
    color: ORANGE,
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 20, // same as Login; 12.5 + 1.5 border + 20 + 1.5 + 12.5 = 48
  }
});
