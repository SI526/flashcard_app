import PageBackground from "@/components/PageBackground";
import StatusBadge from "@/components/StatusBadge";
import { ORANGE, ORANGE_100, TEXT_BLACK, WHITE } from "@/constants/theme";
import { monthYear } from "@/hooks/useCommunityDecks";
import { useDecks } from "@/store/decks";
import LibraryMascot from "@/components/LibraryMascot";
import { setPreviewOrigin } from "@/lib/previewOrigin";
import { router } from "expo-router";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

export default function LibraryScreen() {
  const { decks, isLoading } = useDecks();

  // While decks load, so "Create your first deck" doesn't flash before they arrive.
  if (isLoading) {
    return (
      <PageBackground>
        <View style={styles.emptyContainer}>
          <ActivityIndicator color={ORANGE} />
        </View>
      </PageBackground>
    );
  }

  // No decks yet: invite the user to make their first one.
  if (decks.length === 0) {
    return (
      <PageBackground>
        <View style={styles.emptyContainer}>
          <View style={styles.emptyContent}>
            <Text style={styles.introText}>Create your first deck to get started!</Text>
            <Pressable
              style={styles.emptyButton}
              onPress={() => router.navigate("/create")}
            >
              <Text style={styles.emptyButtonText}>Create New Deck</Text>
            </Pressable>
          </View>
        </View>
      </PageBackground>
    );
  }

  // Has decks: Your Library.
  return (
    <PageBackground>
      <ScrollView style={styles.container} contentContainerStyle={{ padding: 24, paddingTop: 84 }}>
        {/* Title and Create New Deck button at the top, mascot on the right */}
        <View style={styles.headerRow}>
          <View style={styles.header}>
            <Text style={styles.libraryText}>Your Library</Text>
            <Pressable
              style={styles.buttonContainer}
              onPress={() => router.navigate("/create")}
            >
              <Text style={styles.buttonText}>Create New Deck</Text>
            </Pressable>
          </View>
          <LibraryMascot />
        </View>
        <View style={styles.deckList}>
        {decks.map((deck) => (
          <Pressable
            key={deck.id}
            onPress={() => {
              setPreviewOrigin("library"); // its Back button returns here
              router.push({ pathname: "/preview", params: { id: deck.id } });
            }}
          >
            <View style={styles.decks}>
              {/* Date and deck name on top, with the description and card count below */}
              <View style={styles.deckInfo}>
                <View style={styles.deckHeading}>
                  <Text style={styles.deckDate}>{monthYear(deck.createdAt)}</Text>
                  {/* Up to 2 lines, then "…"; Deck Preview shows the full title.
                      Screen readers still read all of it. */}
                  <Text style={styles.deckTitle} numberOfLines={2} ellipsizeMode="tail">
                    {deck.title}
                  </Text>
                </View>
                <View style={styles.deckDetails}>
                  <Text style={styles.deckDetail}>{deck.description}</Text>
                  {/* "12 Cards · Created by You", with "You" in bold */}
                  <Text style={styles.deckDetail}>
                    {deck.cards.length} {deck.cards.length === 1 ? "Card" : "Cards"} · Created by{" "}
                    <Text style={styles.deckDetailBold}>You</Text>
                  </Text>
                </View>
              </View>
              <StatusBadge status={deck.status} />
            </View>
          </Pressable>
        ))}
        </View>
      </ScrollView>
    </PageBackground>
  );
}
const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  // No-decks (and loading) page: centered on the screen
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  emptyContent: {
    width: "100%",
    maxWidth: 337,
    alignItems: "center",
    gap: 72, // between the message and the button
  },
  introText: {
    color: TEXT_BLACK,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 28,
    lineHeight: 34,
  },
  emptyButton: {
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 24,
    backgroundColor: ORANGE,
  },
  emptyButtonText: {
    color: WHITE,
    fontSize: 14,
    fontWeight: "600",
  },
  // The title and button on the left, the mascot on the right
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 36, // space between the header and the first deck
  },
  // Wraps the Your Library title and the Create New Deck button
  header: {
    flex: 1,
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 15,
  },
  // Wraps all the deck cards
  deckList: {
    // Layout (alignItems left at the default stretch, so the cards stay full width)
    alignSelf: "stretch",
    gap: 12,
  },
  libraryText: {
    color: "#000000",
    fontFamily: "Inter_600SemiBold",
    fontSize: 28,
    lineHeight: 34,
  },
  decks: {
    // Layout: deck info on the left, status badge in the top-right corner
    flexDirection: "row",
    alignItems: "flex-start",
    alignSelf: "stretch",
    padding: 20,
    justifyContent: "center",
    gap: 16, // space between a long, wrapped title and the badge
    borderRadius: 8,
    borderWidth: 1,
    borderColor: ORANGE_100,
    backgroundColor: WHITE,
  },
  // Wraps the deck name, description and card count
  deckInfo: {
    flex: 1, // takes the space left of the badge; long names wrap
    alignItems: "flex-start",
    gap: 24,
  },
  // Date over the deck name
  deckHeading: {
    gap: 4,
  },
  // "Nov 2026" (Text Font/C1. Caption)
  deckDate: {
    color: "rgba(0, 0, 0, 0.40)",
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    lineHeight: 16,
  },
  deckTitle: {
    color: "#000000",
    fontFamily: "Inter_600SemiBold",
    fontSize: 24,
    lineHeight: 28,
  },
  // Wraps the description and card count
  deckDetails: {
    gap: 4,
  },
  deckDetail: {
    // Typography (Text Font/C1. Caption), for the description and card count
    color: "rgba(0, 0, 0, 0.70)",
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    lineHeight: 16,
  },
  // "You" in "Created by You" (Text Font/C1. Caption, bold)
  deckDetailBold: {
    fontFamily: "Inter_700Bold",
  },
  buttonContainer: {
    minHeight: 40,
    paddingVertical: 12,
    paddingHorizontal: 16,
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
});
