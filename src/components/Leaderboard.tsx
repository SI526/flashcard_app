import { BackIcon, GreyDotIcon, MedalRibbonIcon, SearchIcon } from "@/components/Icons";
import { useActiveHoppers } from "@/hooks/useActiveHoppers";
import { ORANGE, ORANGE_100, TEXT_BLACK, WHITE } from "@/constants/theme";
import {
  LEADERBOARD_LOAD_ERROR,
  type LeaderboardEntry,
  thisWeek,
  type useLeaderboard,
} from "@/hooks/useLeaderboard";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

// The leaderboard data, loaded once by the Community tab and shared by every part below.
type LeaderboardData = ReturnType<typeof useLeaderboard>;

const GREY_500 = "#6D717F";
const BROWN = "#5C2A0A";
const PRIMARY_900 = "#431D08"; // Color/Primary/Primary-900, the rank numbers
const PRIMARY_50 = "#FFF5EB"; // Color/Primary/Primary-50, the rank circles
const PRIMARY_100 = "#FFE6CC"; // Color/Primary/Primary-100, the row in Your standing
const PRIMARY_600 = "#A94300"; // Color/Primary/Primary-600, "This week · …"
const PRIMARY_800 = "#652B06"; // Color/Primary/Primary-800, text in Your standing

// Keeps a rank number in the exact middle of its circle: centered across, and
// without Android's extra space above the text that pushes it down.
const centeredNumber = {
  width: "100%",
  textAlign: "center",
  textAlignVertical: "center",
  includeFontPadding: false,
} as const;

// "Leaderboard" + "This week · Nov 16–22", shared by both views.
function Heading() {
  return (
    <View style={styles.heading}>
      <Text role="heading" style={styles.title}>
        Leaderboard
      </Text>
      <Text style={styles.week}>This week · {thisWeek().label}</Text>
    </View>
  );
}

// "30 Active Hoppers" pill: how many people are studying right now (including
// you), live. Green when anyone is, grey at 0. Shown even when no one is ranked.
function ActivePill() {
  const count = useActiveHoppers();
  const none = count === 0;
  return (
    <View style={[styles.activePill, none && styles.activePillNone]}>
      {none ? <GreyDotIcon /> : <View style={styles.activeDot} />}
      <Text style={[styles.activeText, none && styles.activeTextNone]}>
        {count} Active {count === 1 ? "Hopper" : "Hoppers"}
      </Text>
    </View>
  );
}

// Loading spinner or error message, or null once the data is ready.
function LoadState({ data }: { data: LeaderboardData }) {
  if (data.isLoading) return <ActivityIndicator color={ORANGE} style={styles.spinner} />;
  if (data.failed)
    return (
      <Text role="alert" style={styles.errorText}>
        {LEADERBOARD_LOAD_ERROR}
      </Text>
    );
  return null;
}

// First view of the Leaderboard: your minutes this week.
//   No minutes yet: sad mascot, "Start Studying" opens the Library tab.
//   Some minutes:   happy mascot, "See Leaderboard" opens the ranked list.
export default function Leaderboard({
  data,
  onSeeRanks,
}: {
  data: LeaderboardData;
  onSeeRanks: () => void;
}) {
  const { myMinutes, isLoading, failed } = data;
  const hasStudied = myMinutes > 0;

  return (
    <View style={styles.leaderboard}>
      <Heading />
      {isLoading || failed ? (
        <LoadState data={data} />
      ) : (
        <>
          <View style={styles.mascotArea}>
            <Image
              source={
                hasStudied
                  ? require("@/assets/images/mascot-joyful.png")
                  : require("@/assets/images/mascot-crying.png")
              }
              style={hasStudied ? styles.happyMascot : styles.sadMascot}
              contentFit="contain"
              accessibilityIgnoresInvertColors
            />
            <Text style={styles.mascotText}>
              {hasStudied
                ? "You’re on a roll this week, keep it up hopper!"
                : "No study minutes logged\nthis week yet."}
            </Text>
            <ActivePill />
          </View>

          {/* Your own minutes this week */}
          <View style={styles.yourTime}>
            <Text style={styles.yourTimeLabel}>Your study time</Text>
            <Text style={styles.yourMinutes}>{myMinutes} minute(s)</Text>
            <Pressable
              role="button"
              onPress={hasStudied ? onSeeRanks : () => router.navigate("/library")}
              style={({ pressed }) => [styles.button, pressed && styles.pressed]}
            >
              <Text style={styles.buttonText}>
                {hasStudied ? "See Leaderboard" : "Start Studying"}
              </Text>
            </Pressable>
            <Text style={styles.hint}>
              {hasStudied
                ? "Keep collecting study time to rank higher. The leaderboard resets weekly."
                : "Log at least 1 study minute this week to join. The leaderboard resets weekly."}
            </Text>
          </View>
        </>
      )}
    </View>
  );
}

// Rank in a circle; first place gets a gold medal with ribbons.
function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) {
    return (
      <View style={styles.medal}>
        <View style={styles.ribbon}>
          <MedalRibbonIcon />
        </View>
        <View style={styles.medalCircle}>
          <Text style={styles.medalText}>1</Text>
        </View>
      </View>
    );
  }
  return (
    <View style={styles.rankCircle}>
      <Text style={styles.rankText}>{rank}</Text>
    </View>
  );
}

// Second view (from "See Leaderboard"): everyone ranked by minutes, with a
// name search. Your own place floats at the bottom (YourStanding).
export function LeaderboardRanks({
  data,
  onBack,
}: {
  data: LeaderboardData;
  onBack: () => void;
}) {
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  // Searching keeps each person's real rank.
  const shown = query
    ? data.entries.filter((entry) => displayName(entry).toLowerCase().includes(query))
    : data.entries;

  return (
    <View style={styles.leaderboard}>
      <Pressable
        role="button"
        accessibilityLabel="Back"
        onPress={onBack}
        hitSlop={8}
        style={styles.backButton}
      >
        <BackIcon color={TEXT_BLACK} />
      </Pressable>

      <View style={styles.ranksHeading}>
        <Heading />
        <View style={styles.pillLeft}>
          <ActivePill />
        </View>
      </View>

      {/* The border turns gray once something is typed */}
      <View style={[styles.searchBox, search !== "" && styles.searchBoxFilled]}>
        <SearchIcon color={GREY_500} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search names"
          placeholderTextColor={GREY_500}
          accessibilityLabel="Search names"
          autoCorrect={false}
          returnKeyType="search"
          style={styles.searchInput}
        />
      </View>

      {data.isLoading || data.failed ? (
        <LoadState data={data} />
      ) : shown.length === 0 ? (
        <Text style={styles.noResults}>
          {query ? "No one by that name this week." : "No study minutes logged this week yet."}
        </Text>
      ) : (
        <View style={styles.rankList}>
          {shown.map((entry, index) => (
            <View
              key={entry.userId}
              style={[styles.rankRow, index < shown.length - 1 && styles.rankDivider]}
            >
              <RankBadge rank={entry.rank} />
              <Text style={styles.rankName}>
                {displayName(entry)}
                {entry.userId === data.me?.userId && " (You)"}
              </Text>
              <Text style={styles.rankMinutes}>{entry.minutes} min</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

// Orange "Your standing" bar that floats above the bottom of the ranked list.
// Not shown if you have no minutes this week (you aren't ranked).
export function YourStanding({ data }: { data: LeaderboardData }) {
  const { me } = data;
  if (!me) return null;

  return (
    <View style={styles.standing}>
      <View style={styles.standingTop}>
        <Image
          source={require("@/assets/images/mascot-standing.png")}
          style={styles.standingMascot}
          contentFit="contain"
          accessibilityIgnoresInvertColors
        />
        <Text style={styles.standingTitle}>Your standing</Text>
      </View>
      <View style={styles.standingRow}>
        <View style={styles.standingRankAndName}>
          <Text style={styles.standingRank}>#{me.rank}</Text>
          <Text style={styles.standingName}>
            {displayName(me)} (you)
          </Text>
        </View>
        <Text style={styles.standingMinutes}>{me.minutes} min</Text>
      </View>
    </View>
  );
}

// People who haven't set a name show as "Hopper".
function displayName(entry: LeaderboardEntry) {
  return entry.name || "Hopper";
}

const styles = StyleSheet.create({
  leaderboard: {
    gap: 40,
  },
  heading: {
    gap: 4,
  },
  title: {
    color: TEXT_BLACK,
    fontFamily: "Inter_600SemiBold",
    fontSize: 28,
    lineHeight: 34,
  },
  // "This week · Nov 30 – Dec 6" (Text Font/S2. Subtitle)
  week: {
    color: PRIMARY_600,
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 24,
  },
  spinner: {
    marginTop: 24,
  },
  errorText: {
    color: "#C62828",
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    lineHeight: 18,
  },
  // The mascot, its message and the Active Hoppers pill
  mascotArea: {
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "stretch",
    gap: 40,
    marginTop: 24,
    paddingHorizontal: 50,
  },
  sadMascot: {
    width: 170,
    aspectRatio: 200 / 169, // mascot-crying.png's own shape
  },
  // Same size as the crying one, so the page doesn't shift between the two.
  happyMascot: {
    width: 170,
    aspectRatio: 200 / 169, // mascot-joyful.png's own shape
  },
  // "You're on a roll this week, keep it up hopper!" / "No study minutes logged
  // this week yet." Hugs its text (alignSelf center), centered under the mascot.
  mascotText: {
    alignSelf: "center",
    color: "rgba(0, 0, 0, 0.40)",
    textAlign: "center",
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    lineHeight: 19.2, // 120%
  },
  // "30 Active Hoppers"
  activePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: -8, // sits closer to the text above than the 24 gap
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: "#C9EBD2",
    boxShadow: "0 2px 4px rgba(0, 0, 0, 0.12)",
  },
  activeDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#34A853",
  },
  activeText: {
    color: "#1B3A24",
    fontFamily: "Inter_700Bold",
    fontSize: 12,
    lineHeight: 16,
  },
  // Grey version for "0 Active Hoppers"
  activePillNone: {
    gap: 2,
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 18,
    backgroundColor: "#E5E7EA",
    boxShadow: "0 2px 2px 0 rgba(0, 0, 0, 0.15)",
  },
  activeTextNone: {
    color: "rgba(0, 0, 0, 0.50)",
  },
  // "Your study time" card
  yourTime: {
    gap: 16,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: ORANGE_100,
    backgroundColor: "rgba(255, 255, 255, 0.8)",
  },
  yourTimeLabel: {
    marginBottom: -8, // sits closer to the minutes than the 16 gap
    color: GREY_500,
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    lineHeight: 20,
  },
  yourMinutes: {
    color: BROWN,
    fontFamily: "Inter_600SemiBold",
    fontSize: 24,
    lineHeight: 28,
  },
  button: {
    height: 40,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    backgroundColor: ORANGE,
  },
  buttonText: {
    color: WHITE,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 16,
  },
  hint: {
    color: GREY_500,
    textAlign: "center",
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    lineHeight: 20,
  },
  pressed: {
    opacity: 0.8,
  },

  // ─── Ranked list ───
  // Round grey button around the back arrow (same as the community deck preview)
  backButton: {
    alignSelf: "flex-start",
    width: 40,
    height: 40,
    marginBottom: -16, // closer to the title than the 40 gap
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 20,
    backgroundColor: "rgba(0, 0, 0, 0.08)",
  },
  ranksHeading: {
    gap: 20,
    marginBottom: -16, // closer to the search box than the 40 gap
  },
  // The pill is left-aligned here, not centered
  pillLeft: {
    alignSelf: "flex-start",
    paddingTop: 8, // undoes the pill's -8 from the mascot view
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    height: 48,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ORANGE_100,
    backgroundColor: WHITE,
  },
  searchBoxFilled: {
    borderColor: "#E5E7EA",
  },
  // "Search names" placeholder: #6D717F (placeholderTextColor), Text Font/B1. Body.
  // The 24 line height is the input's height instead of lineHeight, which
  // cuts off typed text on iOS.
  searchInput: {
    flex: 1,
    height: 24,
    padding: 0,
    color: TEXT_BLACK,
    fontFamily: "Inter_400Regular",
    fontSize: 16,
    textAlignVertical: "center",
    includeFontPadding: false,
  },
  noResults: {
    color: "#A0958C",
    textAlign: "center",
    fontFamily: "Inter_500Medium",
    fontSize: 16,
    lineHeight: 20,
  },
  // One white card holding every row, with lines between them
  rankList: {
    marginTop: -16, // closer to the search box than the 40 gap
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: ORANGE_100,
    backgroundColor: WHITE,
  },
  rankRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
    paddingVertical: 10,
  },
  rankDivider: {
    borderBottomWidth: 1,
    borderBottomColor: ORANGE_100,
  },
  // Ranks 2 and below
  rankCircle: {
    width: 34,
    height: 34,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 18,
    backgroundColor: PRIMARY_50,
  },
  rankText: {
    color: PRIMARY_900,
    fontFamily: "Inter_600SemiBold",
    fontSize: 18,
    lineHeight: 28,
    ...centeredNumber,
  },
  // First place: gold circle with the ribbon tails (MedalRibbonIcon) behind it
  medal: {
    width: 34,
    height: 34,
  },
  medalCircle: {
    width: 34,
    height: 34,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 17,
    borderWidth: 2,
    borderColor: "#F1BC3F",
    backgroundColor: "#FFD45A",
  },
  // "1" on the medal
  medalText: {
    color: PRIMARY_900,
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    lineHeight: 21.6, // 120%
    ...centeredNumber,
  },
  // The ribbon behind the circle, centered, with its tails hanging below it
  ribbon: {
    position: "absolute",
    top: 26,
    left: 3.5,
  },
  // Usernames in the ranked list (Text Font/S1. Subtitle)
  rankName: {
    flex: 1,
    color: PRIMARY_900,
    fontFamily: "Inter_600SemiBold",
    fontSize: 18,
    lineHeight: 28,
  },
  // "162 min" in the ranked list (Text Font/S1. Subtitle, regular)
  rankMinutes: {
    flexShrink: 0, // never squeezed by a long name
    color: PRIMARY_900,
    fontFamily: "Inter_400Regular",
    fontSize: 18,
    lineHeight: 28,
  },

  // ─── Your standing (floating bar) ───
  standing: {
    position: "absolute",
    left: 24,
    right: 24,
    bottom: 24,
    minHeight: 96, // 345 × 96 in the design; grows if a long name wraps
    justifyContent: "center",
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: ORANGE,
    boxShadow: "0 4px 4px 0 rgba(0, 0, 0, 0.25)",
  },
  standingTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  standingMascot: {
    width: 44,
    height: 37,
    aspectRatio: 44 / 37,
  },
  // "Your standing" (Text Font/S2. Subtitle)
  standingTitle: {
    color: PRIMARY_50,
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 24,
  },
  // The beige row: "#1  name" on the left, minutes on the right
  standingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 6,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: PRIMARY_100,
  },
  standingRankAndName: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  // "#1" (Text Font/B3. Body, bold)
  standingRank: {
    color: PRIMARY_800,
    fontFamily: "Inter_700Bold",
    fontSize: 14,
    lineHeight: 20,
  },
  standingName: {
    flex: 1,
    color: PRIMARY_800,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  standingMinutes: {
    flexShrink: 0, // never squeezed by a long name
    color: PRIMARY_800,
    fontFamily: "Inter_700Bold",
    fontSize: 14,
    lineHeight: 20,
  },
});
