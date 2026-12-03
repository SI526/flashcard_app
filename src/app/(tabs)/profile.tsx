import PageBackground from "@/components/PageBackground";
import { ORANGE, TEXT_BLACK, TEXT_GREY, WHITE } from "@/constants/theme";
import { AccountsCenterIcon, ChevronRightIcon, FlameIcon, StreakFlameIcon } from "@/components/Icons";
import { type StreakState, useStreaks } from "@/store/streaks";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

// The streak card's heading and message for each streak state.
function streakHeading(state: StreakState, currentStreak: number) {
  if (state === "freshStart") {
    return {
      title: "Ready for a fresh start?",
      message: "Study a card today to start a new streak.",
    };
  }
  return {
    title: `You’re on a ${currentStreak}-day streak! 🔥`,
    // Studied yesterday but not yet today: the streak is still alive, but needs today.
    message:
      state === "keepGoing"
        ? "Study today to keep your streak going."
        : "Keep studying to extend your run.",
  };
}

export default function Profile() {
  const { currentStreak, longestStreak, state, week } = useStreaks();
  const heading = streakHeading(state, currentStreak);

  return (
    <PageBackground>
      <View style={styles.container}>
        {/* Account label, title, and description */}
        <View style={styles.headerGroup}>
          <Text style={styles.account}>Account</Text>
          <View style={styles.titleGroup}>
            <Text style={styles.title}>My profile</Text>
            <Text style={styles.description}>View your account details, study streak, and securely end your session.</Text>
          </View>
        </View>
        {/* Opens the Profile & Settings page */}
        <Pressable style={styles.accountsCenterButton} onPress={() => router.push("/editProfile")}>
          {/* Icon circle with the title and description beside it */}
          <View style={styles.accountsCenterContent}>
            <View style={styles.accountsCenterIconCircle}>
              <AccountsCenterIcon color={WHITE} />
            </View>
            <View style={styles.accountsCenterTextGroup}>
              <Text style={styles.accountsCenterTitle}>Accounts Center</Text>
              <Text style={styles.accountsCenterText}>
                Password, security, preferences, personal details
              </Text>
            </View>
          </View>
          <View style={styles.chevron}>
            <ChevronRightIcon color={TEXT_GREY} />
          </View>
        </Pressable>
        {/* Study streak: heading, current and longest streak, and this week's activity */}
        <View style={styles.signedInContained}>
          {/* Icon circle with the streak message beside it */}
          <View style={styles.streakHeader}>
            <View style={styles.streakIconCircle}>
              <FlameIcon color={WHITE} />
            </View>
            <View style={styles.signedInTextGroup}>
              <Text style={styles.signedInText}>{heading.title}</Text>
              <Text style={styles.syncedText}>{heading.message}</Text>
            </View>
          </View>

          {/* Current streak */}
          <View style={styles.streakStat}>
            <Text style={styles.streakStatLabel}>Current streak</Text>
            <Text style={styles.streakStatValue}>
              {currentStreak} {currentStreak === 1 ? "day" : "days"}
            </Text>
          </View>

          {/* Longest streak */}
          <View style={styles.streakStat}>
            <Text style={styles.streakStatLabel}>Longest streak</Text>
            <Text style={styles.streakStatValue}>
              {longestStreak} {longestStreak === 1 ? "day" : "days"}
            </Text>
          </View>

          {/* Weekly activity, Monday to Sunday */}
          <View style={styles.weeklyActivity}>
            <Text style={styles.weeklyLabel}>Weekly activity</Text>
            <View style={styles.weekRow}>
              {week.map((day) => (
                <View
                  key={day.date}
                  style={styles.dayColumn}
                  accessible
                  // e.g. "Monday, November 10, studied"
                  accessibilityLabel={`${day.label}, ${day.studied ? "studied" : "not studied"}`}
                >
                  {/* Today's letter is bold and black */}
                  <Text style={[styles.dayLetter, day.isToday && styles.dayLetterToday]}>
                    {day.letter}
                  </Text>
                  <View style={[styles.dayCircle, day.studied && styles.dayCircleStudied]}>
                    {day.studied && <StreakFlameIcon color={WHITE} />}
                  </View>
                </View>
              ))}
            </View>
          </View>
        </View>
        {/* Log out lives on Profile & Settings (Accounts Center), not here. */}
      </View>
    </PageBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 80,
  },
  // Wraps the Account label, title, and description
  headerGroup: {
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 8, // between Account and My profile
    alignSelf: "stretch",
  },
  // Wraps the title and description
  titleGroup: {
    alignSelf: "stretch",
    gap: 4, // between My profile and the description
  },
  account: {
    color: ORANGE,
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    lineHeight: 16,
    textTransform: "uppercase",
  },
  title: {
    alignSelf: "stretch",
    color: "#262422",
    fontFamily: "Inter_600SemiBold",
    fontSize: 28,
    lineHeight: 34,
  },
  description: {
    alignSelf: "stretch",
    color: "#777570",
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    lineHeight: 20,
  },
  accountsCenterButton: {
    // Layout: profile icon on the left, text on the right
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center", // icon, text, and arrow line up vertically
    alignSelf: "stretch", // width: 345px → full width inside the page padding
    gap: 12,
    marginTop: 24, // gap between the description and this button
  },
  // Wraps the icon circle and the text, to the left of the arrow
  accountsCenterContent: {
    flex: 1, // flex: 1 0 0 → takes the space left of the arrow
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "flex-start",
    gap: 12, // between the icon circle and the text
  },
  // Orange circle behind the profile icon
  accountsCenterIconCircle: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 20, // half the width makes a circle
    backgroundColor: ORANGE,
  },
  // Right arrow at the end of the Accounts Center button
  chevron: {
    flexShrink: 0, // long text wraps instead of squeezing the arrow
  },
  accountsCenterTextGroup: {
    flex: 1,
  },
  accountsCenterTitle: {
    // Typography (placeholder until the spec arrives)
    color: TEXT_BLACK,
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 20,
  },
  accountsCenterText: {
    color: "#6D717F",
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  // The streak card
  signedInContained: {
    // Layout: heading, streak boxes, and week row stacked
    flexDirection: "column",
    alignItems: "flex-start",
    alignSelf: "stretch",
    gap: 16,
    padding: 16,
    marginTop: 24, // gap between the Accounts Center button and this card
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#0095FF",
    backgroundColor: "#E5F4FF",
  },
  // Streak card styles below are basic layout only; exact styles coming later.
  // Icon circle on the left, streak message on the right
  streakHeader: {
    flexDirection: "row",
    alignItems: "center", // flame circle centered next to the two lines of text
    alignSelf: "stretch",
    gap: 12,
  },
  // Blue circle behind the flame icon
  streakIconCircle: {
    width: 40,
    height: 40,
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 20,
    backgroundColor: "#0095FF",
  },
  // White box for the current or longest streak
  streakStat: {
    flexDirection: "column",
    alignItems: "center",
    alignSelf: "stretch",
    gap: 4,
    padding: 12,
    borderRadius: 8,
    backgroundColor: WHITE,
  },
  streakStatLabel: {
    color: "#6D717F",
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    lineHeight: 16,
    textTransform: "uppercase",
  },
  streakStatValue: {
    color: TEXT_BLACK,
    fontFamily: "Inter_600SemiBold",
    fontSize: 28,
    lineHeight: 34,
  },
  // Weekly activity label and the day row
  weeklyActivity: {
    alignSelf: "stretch",
    gap: 12,
  },
  weeklyLabel: {
    color: TEXT_BLACK,
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    lineHeight: 16,
    textTransform: "uppercase",
  },
  weekRow: {
    // Layout: each day takes an equal share of the width
    flexDirection: "row",
  },
  // One day: letter on top, circle below
  dayColumn: {
    flex: 1,
    flexDirection: "column",
    alignItems: "center",
    gap: 6,
  },
  dayLetter: {
    color: "#6D717F",
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    lineHeight: 16,
  },
  // Today's letter: bold and black, like the mockup
  dayLetterToday: {
    color: TEXT_BLACK,
    fontFamily: "Inter_700Bold",
  },
  // Day not studied: empty grey circle
  dayCircle: {
    width: 28,
    height: 28,
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "#E5E7EA",
    backgroundColor: "#F3F4F6",
  },
  // Day studied: orange circle with a white flame
  dayCircleStudied: {
    borderColor: ORANGE,
    backgroundColor: ORANGE,
  },
  signedInTextGroup: {
    flex: 1,
    gap: 4,
  },
  // "You’re on a N-day streak!"
  signedInText: {
    alignSelf: "stretch",
    color: TEXT_BLACK,
    fontFamily: "Inter_600SemiBold",
    fontSize: 18,
    lineHeight: 28,
  },
  // "Keep studying to extend your run."
  syncedText: {
    alignSelf: "stretch",
    color: "#6D717F",
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    lineHeight: 20,
  },
});
