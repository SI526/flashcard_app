import PopupBackdrop from "@/components/PopupBackdrop";
import {
  ERROR_RED,
  ORANGE,
  ORANGE_100,
  TEXT_BLACK,
  WHITE,
} from "@/constants/theme";
import { useAddToLibrary } from "@/hooks/useCommunityDecks";
import { useDecks } from "@/store/decks";
import { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

export default function AddToDeckPicker({
  setId,
  onClose,
  onAdded,
}: {
  setId: string | null;
  onClose: () => void;
  onAdded: (message: string) => void;
}) {
  const { decks } = useDecks();
  const { addAsNewDeck, addToDeck } = useAddToLibrary();
  // The choice being saved right now ("new" or a deck id), and the last problem.
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState("");

  function close() {
    if (busy) return; // let a save finish first
    setProblem("");
    onClose();
  }

  async function choose(target: "new" | string) {
    if (!setId || busy) return;
    setBusy(target);
    setProblem("");
    try {
      const message =
        target === "new"
          ? await addAsNewDeck(setId)
          : await addToDeck(setId, target);
      setBusy(null);
      onAdded(message);
    } catch (error) {
      setBusy(null);
      // Already in that deck, no longer available, or saving failed
      setProblem(error instanceof Error ? error.message : "");
    }
  }

  return (
    <Modal
      visible={setId !== null}
      transparent
      animationType="fade"
      onRequestClose={close}
    >
      <View style={styles.overlay}>
        <PopupBackdrop />
        <View style={styles.box} role="dialog" aria-modal aria-label="Add to">
          <View style={styles.textGroup}>
            <Text style={styles.title}>Add to…</Text>
            <Text style={styles.description}>
              Choose where to put this set’s cards.
            </Text>
          </View>

          {/* The whole set as a new deck */}
          <Pressable
            role="button"
            onPress={() => choose("new")}
            disabled={busy !== null}
            style={({ pressed }) => [
              styles.newDeckButton,
              pressed && styles.pressed,
            ]}
          >
            {busy === "new" ? (
              <ActivityIndicator color={WHITE} />
            ) : (
              <Text style={styles.newDeckText}>New deck</Text>
            )}
          </Pressable>

          {/* Or onto the end of one of the user's decks */}
          {decks.length > 0 && (
            <View style={styles.deckSection}>
              <Text style={styles.sectionLabel}>Your decks</Text>
              <ScrollView
                style={styles.deckList}
                contentContainerStyle={styles.deckListContent}
              >
                {decks.map((deck) => (
                  <Pressable
                    key={deck.id}
                    role="button"
                    accessibilityLabel={`Add to ${deck.title}`}
                    onPress={() => choose(deck.id)}
                    disabled={busy !== null}
                    style={({ pressed }) => [
                      styles.deckRow,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.deckTitle} numberOfLines={1}>
                      {deck.title}
                    </Text>
                    {busy === deck.id ? (
                      <ActivityIndicator color={ORANGE} size="small" />
                    ) : (
                      <Text style={styles.deckCount}>
                        {deck.cards.length}{" "}
                        {deck.cards.length === 1 ? "card" : "cards"}
                      </Text>
                    )}
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          )}

          {problem !== "" && (
            <Text role="alert" style={styles.problem}>
              {problem}
            </Text>
          )}

          <Pressable
            role="button"
            onPress={close}
            disabled={busy !== null}
            style={({ pressed }) => [
              styles.cancelButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

// Matches the Save changes? popup on Profile & Settings.
const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  box: {
    width: "100%",
    maxHeight: "85%",
    alignItems: "stretch",
    gap: 20,
    paddingVertical: 28,
    paddingHorizontal: 24,
    borderRadius: 16,
    backgroundColor: WHITE,
    boxShadow: "0 8px 32px 0 rgba(19, 25, 39, 0.19)",
  },
  textGroup: {
    gap: 8,
  },
  // "Add to…" (Text Font/S2. Subtitle)
  title: {
    color: TEXT_BLACK,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 24,
  },
  description: {
    color: "#6D717F",
    textAlign: "center",
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  // Filled orange, like Save changes
  newDeckButton: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    backgroundColor: ORANGE,
  },
  newDeckText: {
    color: WHITE,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 20,
  },
  deckSection: {
    gap: 8,
    flexShrink: 1, // the deck list scrolls when there are many decks
  },
  // "Your decks"
  sectionLabel: {
    color: TEXT_BLACK,
    fontFamily: "Inter_700Bold",
    fontSize: 14,
    lineHeight: 20,
  },
  deckList: {
    maxHeight: 260,
  },
  deckListContent: {
    gap: 8,
  },
  // One of the user's decks: name on the left, card count on the right
  deckRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ORANGE_100,
    backgroundColor: WHITE,
  },
  deckTitle: {
    flex: 1,
    color: TEXT_BLACK,
    fontFamily: "Inter_500Medium",
    fontSize: 16,
    lineHeight: 24,
  },
  deckCount: {
    color: "#6D717F",
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  problem: {
    color: ERROR_RED,
    textAlign: "center",
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  // Outlined orange, like Keep editing
  cancelButton: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ORANGE,
    backgroundColor: WHITE,
  },
  cancelText: {
    color: ORANGE,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 20,
  },
  pressed: {
    opacity: 0.8,
  },
});
