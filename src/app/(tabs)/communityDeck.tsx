import AddedToast from "@/components/AddedToast";
import AddToDeckPicker from "@/components/AddToDeckPicker";
import PageBackground from "@/components/PageBackground";
import { AddIcon, BackIcon } from "@/components/Icons";
import { ORANGE, ORANGE_100, TEXT_BLACK, WHITE } from "@/constants/theme";
import { useCommunityDeck } from "@/hooks/useCommunityDecks";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

const GREY_500 = "#6D717F";
// Same lighter orange as the "+" on the Community deck cards.
const ADD_ORANGE = "#F7821B";

// Read-only preview of someone else's public deck, opened from Community.
// Its cards can be read but not edited or starred. "Add to Library" puts it in
// a new deck or one of the user's decks; "Study this set" studies it as is.
export default function CommunityDeckScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { deck, isLoading } = useCommunityDeck(id);
  // The "Add to…" popup, and the "Added to…" toast after it (null = hidden).
  const [picking, setPicking] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const hideToast = useCallback(() => setToast(null), []);

  // Back to Community, where this page is always opened from. (A plain "back"
  // between tabs lands on the first tab, Library, so it goes there directly.)
  const goBack = () => router.navigate("/community");

  return (
    <PageBackground>
      <ScrollView contentContainerStyle={styles.container}>
        <Pressable
          role="button"
          accessibilityLabel="Back to Community"
          onPress={goBack}
          hitSlop={8}
          style={styles.backButton}
        >
          <BackIcon color={TEXT_BLACK} />
        </Pressable>

        {isLoading ? (
          <ActivityIndicator color={ORANGE} style={styles.spinner} />
        ) : !deck ? (
          // Deleted, made private again, or the link is wrong: no contents, just a way back.
          <View style={styles.unavailable}>
            <Text role="alert" style={styles.message}>
              This flashcard set is no longer available.
            </Text>
            <Pressable
              role="button"
              onPress={() => router.navigate("/community")}
              style={({ pressed }) => [styles.returnButton, pressed && styles.pressed]}
            >
              <Text style={styles.returnText}>Back to Community Library</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={styles.header}>
              <Text role="heading" style={styles.deckTitle}>
                {deck.title}
              </Text>
              {deck.description !== "" && (
                <Text style={styles.deckDescription}>{deck.description}</Text>
              )}
              {/* "50 Cards · Created by Name", with the name in bold */}
              <Text style={styles.deckDetail}>
                {deck.cardCount} {deck.cardCount === 1 ? "Card" : "Cards"}
                {deck.ownerName !== "" && (
                  <>
                    {" · Created by "}
                    <Text style={styles.ownerName}>{deck.ownerName}</Text>
                  </>
                )}
              </Text>
              {/* Add to Library ("Add to…" popup) and Study this set (studies it without copying) */}
              <View style={styles.actionRow}>
                <Pressable
                  role="button"
                  onPress={() => setPicking(true)}
                  style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
                >
                  <AddIcon color={WHITE} size={18} />
                  <Text style={styles.addText}>Add to Library</Text>
                </Pressable>
                <Pressable
                  role="button"
                  onPress={() =>
                    router.push({ pathname: "/study", params: { id, community: "1" } })
                  }
                  style={({ pressed }) => [styles.studyButton, pressed && styles.pressed]}
                >
                  <Text style={styles.studyText}>Study this set</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.cardList}>
              {deck.cards.map((card) => (
                <View key={card.id} style={styles.card}>
                  <Text style={styles.term}>{card.term}</Text>
                  <Text style={styles.answer}>{card.answer}</Text>
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>

      {/* "Add to…": a new deck or one of the user's decks; stays on this page after */}
      <AddToDeckPicker
        setId={picking ? id : null}
        onClose={() => setPicking(false)}
        onAdded={(message) => {
          setPicking(false);
          setToast(message);
        }}
      />
      {/* Stays at the bottom of the screen while the page scrolls */}
      <AddedToast message={toast} onHide={hideToast} />
    </PageBackground>
  );
}

// Same look as the Preview page.
const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 24,
    paddingTop: 60,
    gap: 24,
  },
  // Round grey button around the back arrow
  backButton: {
    alignSelf: "flex-start",
    width: 40,
    height: 40,
    marginBottom: 16, // extra space above the title
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 20,
    backgroundColor: "rgba(0, 0, 0, 0.08)",
  },
  spinner: {
    marginTop: 24,
  },
  message: {
    color: GREY_500,
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    lineHeight: 20,
  },
  // "No longer available" message with the way back under it
  unavailable: {
    alignItems: "flex-start",
    gap: 16,
  },
  // Orange button, like Try again on Community
  returnButton: {
    height: 40,
    paddingHorizontal: 24,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    backgroundColor: ORANGE,
  },
  returnText: {
    color: WHITE,
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 16,
  },
  header: {
    alignItems: "flex-start",
    gap: 4,
  },
  deckTitle: {
    alignSelf: "stretch",
    marginBottom: 8, // a little more room under the title
    color: "#000",
    fontFamily: "Inter_600SemiBold",
    fontSize: 28,
    lineHeight: 34,
  },
  deckDescription: {
    alignSelf: "stretch",
    color: "#000",
    fontFamily: "Inter_400Regular",
    fontSize: 16,
    lineHeight: 24,
  },
  deckDetail: {
    color: GREY_500,
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    lineHeight: 16,
  },
  ownerName: {
    fontFamily: "Inter_600SemiBold",
  },
  // "+ Add to Library"
  // Add to Library and Study this set, side by side
  actionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 16,
  },
  addButton: {
    flexDirection: "row",
    height: 32,
    paddingHorizontal: 16,
    gap: 12,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 8,
    backgroundColor: ADD_ORANGE,
  },
  addText: {
    color: WHITE,
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 16,
  },
  // Same size and shape as Add to Library, outlined (like Study starred next to
  // Start Studying on your own deck's page)
  studyButton: {
    height: 32,
    paddingHorizontal: 16,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: ADD_ORANGE,
    backgroundColor: WHITE,
  },
  studyText: {
    color: ADD_ORANGE,
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 16,
  },
  pressed: {
    opacity: 0.8,
  },
  errorText: {
    color: "#C62828",
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    lineHeight: 18,
  },
  cardList: {
    gap: 16,
  },
  card: {
    gap: 24,
    padding: 20,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: ORANGE_100,
    backgroundColor: WHITE,
  },
  term: {
    color: "#000",
    fontFamily: "Inter_500Medium",
    fontSize: 16,
    lineHeight: 24,
  },
  answer: {
    color: "#000",
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    lineHeight: 16,
  },
});
