import CelebrationToast from "@/components/CelebrationToast";
import { GearIcon } from "@/components/Icons";
import PageBackground from "@/components/PageBackground";
import StudySettings from "@/components/StudySettings";
import { ERROR_RED, ORANGE, TEXT_BLACK, WHITE } from "@/constants/theme";
import { useCardOrientation } from "@/hooks/useCardOrientation";
import { useDecks } from "@/store/decks";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

// Figma: 50 from the top of the screen. On phones with a taller status bar, it
// moves down just enough to stay clear of the clock and battery.
const SCREEN_TOP = 50;

// Score box colors (Sprint 4 mockup: "Completed Deck" screenshots).
const KNOWN_GREEN = "#34A853";
const KNOWN_BACKGROUND = "#EAF6EC";
const LEARNING_BACKGROUND = "#FDECEC";

// Card ids passed between screens as one comma-separated route param.
function parseIds(param: string | undefined): string[] {
  return param ? param.split(",").filter(Boolean) : [];
}

// Shown once every card in a study session is marked Know or Still learning.
// A celebration toast with the mascot, then a summary card with the final counts:
//   All known:            "You've reviewed all N cards" + Restart All Flashcards.
//   Some still learning:  "Keep studying!" + Keep Reviewing N Terms + Restart All.
export default function Complete() {
  // From study.tsx: the deck id, which cards were marked Know / Still learning,
  // and `lastCardId`, the card answered last. `cards` is set after a Keep
  // Reviewing session (its cards). `mode` is "starred" after "Study starred".
  // `community` is "1" after "Study this set" on someone else's deck, which isn't
  // in the user's decks; `title` is then its name, for the header.
  const params = useLocalSearchParams<{
    id: string;
    lastCardId?: string;
    mode?: string;
    known?: string;
    learning?: string;
    cards?: string;
    community?: string;
    title?: string;
  }>();
  const { id, lastCardId, mode } = params;
  const isCommunity = params.community === "1";
  // Passed along so the next session also studies the community deck.
  const communityParams = isCommunity ? { community: "1" } : {};

  // Replaced when the new Complete design was merged in (kept for reference). The page now
  // counts the total from the known + still learning cards, so `total` isn't sent.
  // const { id, lastCardId, mode, community, total: totalParam } = useLocalSearchParams<{
  //   id: string;
  //   lastCardId?: string;
  //   mode?: string;
  //   community?: string;
  //   total?: string;
  // }>();
  // const isCommunity = community === "1";
  const { getDeck, updateStatus } = useDecks();
  const deck = getDeck(id);
  const insets = useSafeAreaInsets();
  // The top spacing, applied on top of styles.screen (the bottom and sides still
  // stay clear of the home indicator and screen edges).
  const screenTop = { paddingTop: Math.max(SCREEN_TOP, insets.top) };
  // The celebration stays on the page (it can't be swiped away).
  const [celebrating] = useState(true);
  const [showingSettings, setShowingSettings] = useState(false);
  const orientation = useCardOrientation();

  // Only cards still in the deck (one could have been deleted since). Someone
  // else's set isn't in the user's decks, so its cards are counted as sent.
  const inDeck = (ids: string[]) =>
    deck ? ids.filter((cardId) => deck.cards.some((card) => card.id === cardId)) : ids;
  const known = inDeck(parseIds(params.known));
  const learning = inDeck(parseIds(params.learning));
  const total = known.length + learning.length;

  // Replacing this page with a new Study screen starts the whole deck over from card 1.
  // Passing the same id keeps the same deck; `restarted` shows "Session restarted".
  // Restarting also sets the deck back to "Not started" until the first card is flipped.
  // (Someone else's deck has no status to reset.)
  function restart() {
    if (!isCommunity) updateStatus(id, "not_started").catch(() => {});
    router.replace({ pathname: "/study", params: { id, restarted: "1", ...communityParams } });
  }

  // A new session with only the cards marked Still learning.
  function keepReviewing() {
    router.replace({
      pathname: "/study",
      params: { id, cards: learning.join(","), ...communityParams },
    });
  }

  // Reopens Study on the last card answered, with the other cards keeping their
  // marks. If there's no last card (e.g. it was deleted), it starts over like Restart.
  function backToLastQuestion() {
    if (!lastCardId) {
      restart();
      return;
    }
    router.replace({
      pathname: "/study",
      params: {
        id,
        lastCardId,
        known: known.join(","),
        learning: learning.join(","),
        ...(params.cards ? { cards: params.cards } : {}),
        ...communityParams,
      },
      // Replaced when the new Complete design was merged in (kept for reference):
      // params: lastCardId ? { id, lastCardId, ...communityParams } : { id, ...communityParams },
    });
  }

  // Closes this page and goes to Your Library (instead of stacking a new one on top).
  // After someone else's deck, it goes back to that deck's Community preview.
  function exit() {
    if (isCommunity) router.dismissTo({ pathname: "/communityDeck", params: { id } });
    else router.dismissTo("/library");
  }

  // A new starred session, with whichever cards are starred now.
  function studyStarredAgain() {
    router.replace({ pathname: "/study", params: { id, mode: "starred" } });
  }

  // Back to the deck page, under this one if it's still there.
  function backToDeck() {
    router.dismissTo({ pathname: "/preview", params: { id } });
  }

  if (!deck && !isCommunity) return <Text>Deck not found</Text>;

  if (deck && mode === "starred") {
    const starredCount = deck.cards.filter((card) => card.starred).length;
    return (
      <PageBackground>
        <SafeAreaView edges={["bottom", "left", "right"]} style={[styles.screen, screenTop]}>
          <View style={styles.header}>
            <Pressable role="button" onPress={exit} style={styles.exitButton}>
              <Text style={styles.buttonText}>Finish</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            {celebrating && (
              <CelebrationToast message="Session complete! Nice work!" />
            )}

            <View style={styles.card}>
              <Text style={styles.eyebrow}>Starred terms</Text>
              <Text role="heading" style={styles.title}>
                You’ve reviewed your starred terms!
              </Text>
              <Text style={styles.text}>Your stars are saved for next time.</Text>

              <Pressable
                role="button"
                onPress={studyStarredAgain}
                disabled={starredCount === 0}
                style={({ pressed }) => [
                  styles.primaryButton,
                  styles.firstButton,
                  pressed && styles.pressed,
                  starredCount === 0 && styles.disabled,
                ]}
              >
                <Text style={styles.buttonText}>Study starred again</Text>
              </Pressable>
              {starredCount === 0 && (
                <Text style={styles.guidance}>
                  Star terms on the deck page to create a focused study session.
                </Text>
              )}

              <Pressable
                role="button"
                onPress={backToDeck}
                style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
              >
                <Text style={styles.secondaryButtonText}>Back to deck</Text>
              </Pressable>
            </View>
          </ScrollView>
        </SafeAreaView>
      </PageBackground>
    );
  }

  const allKnown = learning.length === 0;
  const cardsWord = (count: number) => (count === 1 ? "card" : "cards");
  // Replaced when the new Complete design was merged in (kept for reference).
  // `known` and `total` now come from the cards marked in Study (above).
  // // A session only ends once every card is marked known.
  // const total = deck ? deck.cards.length : Number(totalParam ?? 0);
  // const known = total;

  return (
    <PageBackground>
      <SafeAreaView edges={["bottom", "left", "right"]} style={[styles.screen, screenTop]}>
        {/* Deck name on the left; Settings and Exit on the right, like the study screen */}
        <View style={styles.titleHeader}>
          <Text role="heading" numberOfLines={1} style={styles.deckTitle}>
            {deck?.title ?? params.title ?? ""}
          </Text>
          <View style={styles.headerButtons}>
            <Pressable
              role="button"
              accessibilityLabel="Study settings"
              onPress={() => setShowingSettings(true)}
              style={({ pressed }) => [styles.settingsButton, pressed && styles.pressed]}
            >
              <GearIcon color={ORANGE} />
            </Pressable>
            <Pressable role="button" onPress={exit} style={styles.exitButton}>
              <Text style={styles.buttonText}>Exit</Text>
            </Pressable>
          </View>
        </View>

        {/* Earlier Complete page design (progress bar + "Restart Flashcards"), kept
            for later. To bring it back, uncomment this and its styles at the bottom.
        <View style={styles.oldBody}>
          <View style={styles.middleContent}>
            <View
              style={styles.progress}
              accessible
              accessibilityLabel={`${known} of ${total} cards known`}
            >
              <Text style={styles.progressText}>
                {known}/{total}
              </Text>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${(known / total) * 100}%` },
                  ]}
                />
              </View>
            </View>
            <Text style={styles.completeTitle}>You&apos;ve completed studying this deck!</Text>
          </View>

          <View style={styles.actions}>
            <Pressable onPress={restart} style={styles.restartButton}>
              <Text style={styles.buttonText}>Restart Flashcards</Text>
            </Pressable>

            <Pressable onPress={backToLastQuestion} style={styles.backButton}>
              <Text style={styles.backText}>Back to last question</Text>
            </Pressable>
          </View>
        </View>
        */}

        <ScrollView contentContainerStyle={styles.body}>
          {celebrating && (
            <CelebrationToast message="All cards reviewed! Nice work!" />
          )}

          <View style={styles.card}>
            <Text role="heading" style={styles.title}>
              {allKnown ? `You’ve reviewed all ${total} ${cardsWord(total)} 🤩` : "Keep studying!"}
            </Text>
            <Text style={styles.text}>
              {/* Nothing is saved for someone else's deck */}
              {isCommunity
                ? "Take a moment to enjoy the win."
                : "Your progress is saved. Take a moment to enjoy the win."}
            </Text>

            {/* Final counts; together they add up to every card in the session */}
            <View style={styles.scores}>
              {!allKnown && (
                <View
                  style={[styles.score, styles.scoreLearning]}
                  accessible
                  accessibilityLabel={`${learning.length} ${cardsWord(learning.length)} still learning`}
                >
                  <Text style={[styles.scoreNumber, styles.scoreNumberLearning]}>
                    {learning.length}
                  </Text>
                  <Text style={[styles.scoreLabel, styles.scoreLabelLearning]}>
                    {cardsWord(learning.length)} still learning
                  </Text>
                </View>
              )}
              <View
                style={[styles.score, styles.scoreKnown]}
                accessible
                accessibilityLabel={`${known.length} ${cardsWord(known.length)} known`}
              >
                <Text style={[styles.scoreNumber, styles.scoreNumberKnown]}>{known.length}</Text>
                <Text style={[styles.scoreLabel, styles.scoreLabelKnown]}>
                  {cardsWord(known.length)} known
                </Text>
              </View>
            </View>

            {/* Keep Reviewing first when there's something left to learn; Restart
                All Flashcards is then the outlined second choice */}
            <View style={styles.buttons}>
              {!allKnown && (
                <Pressable
                  role="button"
                  onPress={keepReviewing}
                  style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
                >
                  <Text style={styles.buttonText}>
                    Keep Reviewing {learning.length} {learning.length === 1 ? "Term" : "Terms"}
                  </Text>
                </Pressable>
              )}
              <Pressable
                role="button"
                onPress={restart}
                style={({ pressed }) => [
                  allKnown ? styles.primaryButton : [styles.secondaryButton, styles.stackedButton],
                  pressed && styles.pressed,
                ]}
              >
                <Text style={allKnown ? styles.buttonText : styles.secondaryButtonText}>
                  Restart All Flashcards
                </Text>
              </Pressable>
            </View>

            <Pressable
              role="button"
              onPress={backToLastQuestion}
              style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
            >
              <Text style={styles.backText}>Back to last question</Text>
            </Pressable>
          </View>
        </ScrollView>

        <StudySettings
          visible={showingSettings}
          onClose={() => {
            setShowingSettings(false);
            orientation.clearError();
          }}
          termFirst={orientation.termFirst}
          onChangeOrientation={orientation.changeOrientation}
          orientationError={orientation.error}
          onRestart={restart}
        />
      </SafeAreaView>
    </PageBackground>
  );
}

const styles = StyleSheet.create({
  screen: {
    // Layout (Figma: padding 50 24 0 24, gap 36). The top 50 is set in the
    // component (screenTop) so it can stay clear of the status bar.
    flex: 1,
    paddingHorizontal: 24,
    gap: 36, // between the Finish row and the toast
  },
  header: {
    // Finish on the right
    alignItems: "flex-end",
  },
  // Deck name on the left, Settings + Exit on the right (same as the study screen).
  titleHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  deckTitle: {
    flexShrink: 1,
    color: TEXT_BLACK,
    fontFamily: "Inter_600SemiBold",
    fontSize: 18,
    lineHeight: 24,
  },
  headerButtons: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  settingsButton: {
    height: 40,
    padding: 8,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ORANGE,
  },
  exitButton: {
    width: 85,
    minHeight: 40,
    paddingVertical: 12,
    paddingHorizontal: 16,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    backgroundColor: ORANGE,
  },
  // Toast and card, starting at the top under the Finish row. Scrolls on short screens.
  body: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "flex-start",
    gap: 20, // between the toast and the card
  },
  card: {
    width: "100%",
    maxWidth: 490,
    alignItems: "center",
    paddingHorizontal: 32,
    paddingTop: 44,
    paddingBottom: 32,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "#F2D5BB",
    backgroundColor: "rgba(255, 255, 255, 0.9)",
    boxShadow: "0 24px 80px rgba(101, 46, 8, 0.1)",
  },
  eyebrow: {
    marginBottom: 10, // above the title (starred version)
    color: "#A14505",
    fontFamily: "Inter_500Medium",
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.1,
    textTransform: "uppercase",
  },
  title: {
    color: "#131927",
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 28,
    lineHeight: 32,
  },
  text: {
    marginTop: 14,
    color: "#646A75",
    textAlign: "center",
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 21,
  },
  // The count boxes: one full-width box when everything is known, or two side
  // by side (still learning on the left, known on the right).
  scores: {
    alignSelf: "stretch",
    flexDirection: "row",
    gap: 12,
    marginVertical: 28,
  },
  score: {
    flex: 1,
    paddingVertical: 18,
    paddingHorizontal: 8,
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 1,
  },
  scoreKnown: {
    borderColor: KNOWN_GREEN,
    backgroundColor: KNOWN_BACKGROUND,
  },
  scoreLearning: {
    borderColor: ERROR_RED,
    backgroundColor: LEARNING_BACKGROUND,
  },
  scoreNumber: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 32,
    lineHeight: 40,
  },
  scoreNumberKnown: {
    color: KNOWN_GREEN,
  },
  scoreNumberLearning: {
    color: ERROR_RED,
  },
  scoreLabel: {
    textAlign: "center",
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    lineHeight: 16,
  },
  scoreLabelKnown: {
    color: KNOWN_GREEN,
  },
  scoreLabelLearning: {
    color: ERROR_RED,
  },
  // Keep Reviewing and Restart All Flashcards, full width, one above the other.
  buttons: {
    alignSelf: "stretch",
  },
  stackedButton: {
    marginTop: 12,
  },
  primaryButton: {
    minHeight: 48,
    paddingHorizontal: 24,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    backgroundColor: ORANGE,
  },
  buttonText: {
    // Typography (shared by Finish and Start a new session)
    color: WHITE,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 16,
  },
  // Not in the prototype; kept from the earlier Complete page.
  backButton: {
    marginTop: 16,
    paddingVertical: 8,
  },
  backText: {
    color: ORANGE,
    textAlign: "center",
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    lineHeight: 16,
    textTransform: "uppercase",
  },
  pressed: {
    opacity: 0.8,
  },
  disabled: {
    opacity: 0.4,
  },
  // Starred version: no score box, so the buttons need their own space.
  firstButton: {
    marginTop: 28,
  },
  guidance: {
    marginTop: 8,
    color: "#646A75",
    textAlign: "center",
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    lineHeight: 16,
  },
  secondaryButton: {
    minHeight: 48,
    marginTop: 12,
    paddingHorizontal: 24,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ORANGE,
    backgroundColor: "#FFFFFF",
  },
  secondaryButtonText: {
    color: ORANGE,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 16,
  },
  // Styles for the earlier Complete page design (commented out above).
  // To bring it back, uncomment these and add TEXT_BLACK to the theme import.
  // oldBody: {
  //   // Layout: fills the rest of the screen and centers the content in it
  //   flex: 1,
  //   alignItems: "center",
  //   justifyContent: "center",
  //   gap: 116,
  //   paddingHorizontal: 24,
  // },
  // middleContent: {
  //   // Layout
  //   width: "100%",
  //   maxWidth: 342, // Figma's 342, but can shrink on narrow phones
  //   alignItems: "center",
  //   gap: 48,
  // },
  // progress: {
  //   // Layout
  //   alignSelf: "stretch",
  //   alignItems: "center",
  //   gap: 16,
  // },
  // progressText: {
  //   // Typography
  //   color: TEXT_BLACK,
  //   fontFamily: "Inter_400Regular",
  //   fontSize: 14,
  //   lineHeight: 20,
  // },
  // progressTrack: {
  //   // Layout
  //   alignSelf: "stretch",
  //   height: 8,
  //   // Style
  //   borderRadius: 999, // fully rounded ends
  //   backgroundColor: "#D9D9D9", // same gray track as study.tsx
  //   overflow: "hidden",
  // },
  // progressFill: {
  //   // Layout
  //   height: "100%",
  //   // Style
  //   borderRadius: 999,
  //   backgroundColor: ORANGE,
  // },
  // completeTitle: {
  //   // Typography (Figma Text Font/H4)
  //   color: TEXT_BLACK,
  //   textAlign: "center",
  //   fontFamily: "Inter_600SemiBold",
  //   fontSize: 28,
  //   lineHeight: 34,
  // },
  // actions: {
  //   // Layout: buttons stretch to this 176 width
  //   width: 176,
  //   alignItems: "center",
  //   gap: 24,
  // },
  // restartButton: {
  //   // Layout
  //   height: 40,
  //   paddingVertical: 12,
  //   paddingHorizontal: 16,
  //   justifyContent: "center",
  //   alignItems: "center",
  //   alignSelf: "stretch",
  //   // Style
  //   borderRadius: 12,
  //   backgroundColor: ORANGE,
  // },
});
