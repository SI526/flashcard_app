import DeckOptions from "@/components/DeckOptions";
import { BackIcon, MoreIcon } from "@/components/Icons";
import PageBackground from "@/components/PageBackground";
import StarButton from "@/components/StarButton";
import StatusBadge from "@/components/StatusBadge";
import { ORANGE, ORANGE_100, TEXT_BLACK, WHITE } from "@/constants/theme";
import { STAR_ERROR, useStarToggle } from "@/hooks/useStarToggle";
import { getPreviewOrigin } from "@/lib/previewOrigin";
import { type Card, useDecks } from "@/store/decks";
import { useSessions } from "@/store/sessions";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

export default function Preview() {
  // `options` is set when coming back from Edit deck's X, to reopen the More menu.
  const { id, options } = useLocalSearchParams<{ id: string; options?: string }>();
  const { getDeck, deleteDeck, updateStatus } = useDecks();
  const { clearSession } = useSessions();
  const deck = getDeck(id);
  const { toggle, failed } = useStarToggle(id);
  const [showingOptions, setShowingOptions] = useState(false);
  // Opens the More menu once for each new `options` value.
  const [reopenedFor, setReopenedFor] = useState<string | undefined>(undefined);
  if (options && options !== reopenedFor) {
    setReopenedFor(options);
    setShowingOptions(true);
  }

  if (!deck) return <Text>Deck not found</Text>;

  const starredCards = deck.cards.filter((card) => card.starred);
  const starredCount = starredCards.length;

  // One term card: the term with its star on the right, the definition below.
  // Starring a card in All Terms adds it to Starred Terms too.
  const termCard = (card: Card) => (
    <View key={card.id} style={styles.cards}>
      <View style={styles.termRow}>
        <Text style={styles.term}>{card.term}</Text>
        <StarButton starred={card.starred} term={card.term} onPress={() => toggle(card)} />
      </View>
      <Text style={styles.answer}>{card.answer}</Text>
    </View>
  );

  // "Study starred" only includes the cards starred right now; Study reads
  // that list once, when the session starts.
  const study = (mode: "all" | "starred") =>
    router.push({ pathname: "/study", params: mode === "starred" ? { id, mode } : { id } });

  // Back to wherever the deck was opened from: Community for your own public
  // deck opened there, otherwise Library. (A plain "back" between tabs always
  // lands on the first tab, Library, so Community is opened directly.)
  const goBack = () => {
    if (getPreviewOrigin() === "community") router.navigate("/community");
    else if (router.canGoBack()) router.back();
    else router.navigate("/library");
  };

  const editDeck = () => router.push({ pathname: "/editdeck", params: { id } });

  // Clears this deck's study progress: the saved session (viewed, known and still
  // learning cards), and its status goes back to Not Started. The cards and their
  // stars stay. Throws if either fails, so DeckOptions can show an error.
  const resetProgress = async () => {
    await clearSession(id);
    if (deck?.status !== "not_started") await updateStatus(id, "not_started");
  };

  // Deletes the deck and its cards (DeckOptions shows an error and stays open if
  // that fails), then goes back to the Library, which no longer lists it.
  const removeDeck = async () => {
    await deleteDeck(id);
    // The database already deleted its saved session with it; this clears the copy on screen.
    clearSession(id).catch(() => {});
    setShowingOptions(false);
    router.navigate("/library");
  };

  return (
    <PageBackground>
      <ScrollView contentContainerStyle={ styles.container }>
        {/* Back on the left, the More menu (Edit deck, Delete Set) on the right */}
        <View style={styles.topBar}>
          <Pressable
            role="button"
            accessibilityLabel="Back"
            onPress={goBack}
            style={({ pressed }) => [styles.circleButton, pressed && styles.pressed]}
          >
            <BackIcon color={TEXT_BLACK} />
          </Pressable>
          <Pressable
            role="button"
            accessibilityLabel="More options"
            accessibilityHint="Edit or delete this deck"
            onPress={() => setShowingOptions(true)}
            style={({ pressed }) => [styles.circleButton, pressed && styles.pressed]}
          >
            <MoreIcon color={TEXT_BLACK} />
          </Pressable>
        </View>
        <View style={styles.header}>
          {/* Title and description on the left, status badge on the right */}
          <View style={styles.titleRow}>
            <View style={styles.deckInfo}>
              <Text style={styles.deckTitle}>{deck.title}</Text>
              <Text style={styles.deckDescription}>{deck.description}</Text>
            </View>
            <StatusBadge status={deck.status} />
          </View>
          {/* "Start Studying": every card */}
          <Pressable
            role="button"
            style={({ pressed }) => [styles.startStudyButton, pressed && styles.pressed]}
            onPress={() => study("all")}
          >
            <Text style={styles.startStudyText}>Start Studying</Text>
          </Pressable>
        </View>
        {failed && (
          <Text role="alert" style={styles.errorText}>
            {STAR_ERROR}
          </Text>
        )}

        {/* Starred Terms, with its own study button (mockup "Study Starred Terms").
            With nothing starred yet, it explains how to add some. */}
        <View style={styles.section}>
          <Text role="heading" style={styles.sectionTitle}>
            Starred Terms
          </Text>
          {starredCount === 0 ? (
            <Text style={styles.guidance}>Star terms below to create a focused study session.</Text>
          ) : (
            <>
              <Pressable
                role="button"
                accessibilityHint={`Studies your ${starredCount} starred ${starredCount === 1 ? "card" : "cards"}`}
                style={({ pressed }) => [styles.studyStarredButton, pressed && styles.pressed]}
                onPress={() => study("starred")}
              >
                <Text style={styles.studyStarredText}>Study Starred Terms</Text>
              </Pressable>
              <View style={styles.cardList}>{starredCards.map(termCard)}</View>
            </>
          )}
        </View>

        {/* Every card in the deck, starred or not, in deck order */}
        <View style={styles.section}>
          <Text role="heading" style={styles.sectionTitle}>
            All Terms
          </Text>
          <View style={styles.cardList}>{deck.cards.map(termCard)}</View>
        </View>
      </ScrollView>
      <DeckOptions
        deck={deck}
        visible={showingOptions}
        onClose={() => setShowingOptions(false)}
        onEdit={editDeck}
        onReset={resetProgress}
        onDelete={removeDeck}
      />
    </PageBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1, // not flex: 1, which would stop long decks from scrolling
    padding: 24,
    paddingTop: 60, // 60 from the top of the screen to the back / more buttons
  },
  // Back and More, at opposite ends above the title
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginHorizontal: -3, // width: 351px, 3 wider on each side than the page's 345
    marginBottom: 24, // space above the title
  },
  // 38px grey circle around each 30px icon
  circleButton: {
    width: 38,
    height: 38,
    padding: 4,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
    borderRadius: 100,
    backgroundColor: "rgba(158, 162, 174, 0.20)", // Grey-400 at 20%
  },
  // Wraps the title row and the Start Studying button
  header: {
    alignItems: "flex-start",
    gap: 16,
  },
  // Title + description on the left, status badge on the right
  titleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    alignSelf: "stretch",
    gap: 16, // space between a long, wrapped title and the badge
  },
  // Wraps the title + description
  deckInfo: {
    flex: 1, // takes the space left of the badge; long titles wrap
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 12,
  },
  deckTitle: {
    alignSelf: "stretch",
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
  // "Starred Terms" or "All Terms": a heading, then its cards
  section: {
    alignItems: "flex-start",
    gap: 16,
    marginTop: 30, // space above each heading
  },
  sectionTitle: {
    color: "#000",
    fontFamily: "Inter_600SemiBold",
    fontSize: 18,
    lineHeight: 24,
  },
  // Wraps a section's term cards
  cardList: {
    width: "100%", // full width inside the page padding
    flexDirection: "column",
    gap: 16,
  },
  cards: {
    alignSelf: "stretch",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 24, // between the term and definition
    padding: 20,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: ORANGE_100,
    backgroundColor: WHITE,
  },
  // The term with its star on the right.
  termRow: {
    alignSelf: "stretch",
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  term: {
    flex: 1, // let long terms wrap beside the star instead of getting cut off
    paddingTop: 6, // lines the first line up with the middle of the star
    color: "#000",
    fontFamily: "Inter_500Medium",
    fontSize: 16,
    lineHeight: 24,
  },
  answer: {
    alignSelf: "stretch",
    color: "#000",
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    lineHeight: 16,
  },
  startStudyButton: {
    alignSelf: "flex-start",
    flexShrink: 0,
    minHeight: 40,
    paddingVertical: 12,
    paddingHorizontal: 16,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    backgroundColor: ORANGE,
  },
  startStudyText: {
    color: WHITE,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 16,
  },
  buttonText: {
    textAlign: "center",
  },
  // "Study Starred Terms": outlined, a little smaller than Start Studying (mockup)
  studyStarredButton: {
    minHeight: 32,
    paddingVertical: 6.5, // 8 minus the 1.5 border (React Native counts borders in the height)
    paddingHorizontal: 18,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ORANGE,
    backgroundColor: "#FFFFFF",
  },
  studyStarredText: {
    color: ORANGE,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 16,
  },
  guidance: {
    color: "#646A75",
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    lineHeight: 16,
  },
  errorText: {
    marginTop: 16,
    color: "#C62828",
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    lineHeight: 18,
  },
  pressed: {
    opacity: 0.8,
  },
});
