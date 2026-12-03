import PopupBackdrop from "@/components/PopupBackdrop";
import AddedToast from "@/components/AddedToast";
import ImportDeckSheet from "@/components/ImportDeckSheet";
import PageBackground from "@/components/PageBackground";
import { ERROR_RED, ORANGE, ORANGE_100, TEXT_BLACK, WHITE } from "@/constants/theme";
import {
  AddIcon,
  CheckIcon,
  CloseIcon,
  DocumentIcon,
  DownloadIcon,
  RadioIcon,
  TrashIcon,
} from "@/components/Icons";
import { setPreviewOrigin } from "@/lib/previewOrigin";
import { useDecks } from "@/store/decks";
import type { ImportResult } from "@/utils/importDeck";
import { setLeaveGuard } from "@/utils/leaveGuard";
import { router } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Modal,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputKeyPressEventData,
  View,
} from "react-native";

// About how long the Import Study Deck sheet takes to slide away.
const SHEET_CLOSE_MS = 400;

// Keyboard shortcuts while typing (web, or a hardware keyboard):
//   Tab / Shift+Tab: next / previous text box (title, description, then each
//     card's term and definition), skipping the delete buttons in between.
//   Enter: title → description → first card; in a card, the next card's term
//     (a new card is added after the last one). Shift+Enter still adds a new
//     line to a definition on web.
type FieldKey = "title" | "description" | `${number}-term` | `${number}-answer`;

// On web the key event is React's own (it has shiftKey and preventDefault).
type WebKeyEvent = NativeSyntheticEvent<TextInputKeyPressEventData> & {
  shiftKey?: boolean;
  preventDefault: () => void;
};

export default function CreateScreen() {
  // The Import Study Deck sheet; the green "12 cards were imported" pill after an
  // import (null = hidden); and a note under the button if lines were skipped ("" = none)
  const [importing, setImporting] = useState(false);
  const [importToast, setImportToast] = useState<string | null>(null);
  const hideImportToast = useCallback(() => setImportToast(null), []);
  const [importNotice, setImportNotice] = useState("");
  // The last imported file's name, shown on the import button ("" = none yet)
  const [importedFileName, setImportedFileName] = useState("");
  const [deckTitle, setDeckTitle] = useState("");
  const [deckDescription, setDeckDescription] = useState("");
  // Optional subject or topic tags, e.g. ["Biology"]. `tagInput` is what's being
  // typed in the tag box; pressing return turns it into a tag chip.
  const [deckTags, setDeckTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  // "Visible to": Everyone (shows on Community) or Just me. Private unless they choose Everyone.
  const [isPublic, setIsPublic] = useState(false);
  const [cards, setCards] = useState([{ id: 1, term: "", answer: "" }]);
  const [showCardErrors, setShowCardErrors] = useState(false);
  const [cardCountError, setCardCountError] = useState("");
  const [titleError, setTitleError] = useState("");
  const [descriptionError, setDescriptionError] = useState("");
  const [saveError, setSaveError] = useState("");
  // Which box the user is typing in, so it gets the orange border (like Edit Profile's name).
  const [focusedField, setFocusedField] = useState<"title" | "description" | "tag" | null>(null);
  const { addDeck } = useDecks();

  // Something has been typed (or cards added/removed) since the form was empty.
  const hasChanges =
    deckTitle !== "" ||
    deckDescription !== "" ||
    deckTags.length > 0 ||
    tagInput !== "" ||
    isPublic ||
    cards.length !== 1 ||
    cards.some((card) => card.term !== "" || card.answer !== "");

  // "Discard this deck?" popup, shown when a tab is tapped with an unfinished deck.
  // `pendingLeave` is the tab switch to finish if they choose to discard.
  const [pendingLeave, setPendingLeave] = useState<(() => void) | null>(null);

  // While there are changes, the tab bar asks this screen before leaving it.
  useEffect(() => {
    if (!hasChanges) return;
    return setLeaveGuard("create", (leave) => {
      setPendingLeave(() => leave); // a function in state needs the () => wrapper
      return true; // stop the tab switch; the popup decides
    });
  }, [hasChanges]);

  // Empties the form back to how it starts.
  function clearForm() {
    setDeckTitle("");
    setDeckDescription("");
    setDeckTags([]);
    setTagInput("");
    setIsPublic(false);
    setCards([{ id: 1, term: "", answer: "" }]); // same as the starting form
    setShowCardErrors(false);
    setTitleError("");
    setDescriptionError("");
    setCardCountError("");
    setSaveError("");
    setImportNotice("");
    setImportedFileName("");
  }

  // Import Study Deck: the file's cards go into the form for the user to check
  // before saving. Blank cards are replaced; cards already typed are kept, with
  // the imported ones after them. An empty Title gets the file's name.
  function importCards(result: ImportResult, fileName: string) {
    const startId = Date.now();
    const imported = result.cards.map((card, index) => ({ id: startId + index, ...card }));
    setCards((previousCards) => [
      ...previousCards.filter((card) => card.term.trim() !== "" || card.answer.trim() !== ""),
      ...imported,
    ]);
    if (deckTitle.trim() === "") setDeckTitle(fileName.replace(/\.docx$/i, ""));
    const count = imported.length;
    const skipped = result.skipped;
    // Shown once the sheet has finished sliding away, so it isn't hidden behind it.
    const message = `${count} ${count === 1 ? "card was" : "cards were"} imported`;
    setTimeout(() => setImportToast(message), SHEET_CLOSE_MS);
    setImportedFileName(fileName);
    // Skipped lines stay noted under the button, so the user can fix the file.
    setImportNotice(
      skipped > 0
        ? `${skipped} ${skipped === 1 ? "line was" : "lines were"} skipped because ${skipped === 1 ? "it didn’t" : "they didn’t"} have a term and definition separated by a dash.`
        : "",
    );
    setShowCardErrors(false);
    setCardCountError("");
    setImporting(false);
  }

  // "Discard deck": clear the form, then go to the tab they tapped.
  function discardAndLeave() {
    const leave = pendingLeave;
    setPendingLeave(null);
    clearForm();
    leave?.();
  }

  // The tags with whatever is still typed in the tag box added on (skipping
  // blanks and repeats, ignoring upper/lower case).
  function tagsWith(text: string) {
    const tag = text.trim();
    if (tag === "" || deckTags.some((t) => t.toLowerCase() === tag.toLowerCase())) {
      return deckTags;
    }
    return [...deckTags, tag];
  }

  // Return in the tag box: the typed text becomes a tag chip and the box empties.
  function addTag() {
    setDeckTags(tagsWith(tagInput));
    setTagInput("");
  }

  function removeTag(tag: string) {
    setDeckTags((tags) => tags.filter((t) => t !== tag));
  }

  function changeCardText(id: number, field: "term" | "answer", text: string) {
    setCards((previousCards) =>
      previousCards.map((card) =>
        card.id === id ? { ...card, [field]: text } : card,
      ),
    );
  }
  function addCard() {
    const id = Date.now();
    setCards((previousCards) => [...previousCards, { id, term: "", answer: "" }]);
    return id;
  }

  // ─── Keyboard navigation between text boxes ───
  const inputs = useRef(new Map<FieldKey, TextInput>());
  // A box to focus once it exists (a card added by Enter renders on the next pass).
  const pendingFocus = useRef<FieldKey | null>(null);

  // Saves (or forgets) each text box, so the keys below can move focus to it.
  function setInput(key: FieldKey, input: TextInput | null) {
    if (input) inputs.current.set(key, input);
    else inputs.current.delete(key);
  }

  useEffect(() => {
    const key = pendingFocus.current;
    if (key === null) return;
    pendingFocus.current = null;
    inputs.current.get(key)?.focus();
  }, [cards]);

  function focusField(key: FieldKey) {
    inputs.current.get(key)?.focus();
  }

  // Tab / Shift+Tab, through every text box top to bottom. At either end, Tab
  // leaves the form as normal (returns false).
  function moveFocus(from: FieldKey, step: 1 | -1) {
    const order: FieldKey[] = [
      "title",
      "description",
      ...cards.flatMap((card): FieldKey[] => [`${card.id}-term`, `${card.id}-answer`]),
    ];
    const next = order[order.indexOf(from) + step];
    if (next === undefined) return false;
    focusField(next);
    return true;
  }

  // Enter: title → description → first card; in a card, the next card's term,
  // adding a card after the last one.
  function handleEnter(key: FieldKey) {
    if (key === "title") {
      focusField("description");
      return;
    }
    const index = key === "description" ? -1 : cards.findIndex((card) => key.startsWith(`${card.id}-`));
    const next = cards[index + 1];
    if (next) focusField(`${next.id}-term`);
    else pendingFocus.current = `${addCard()}-term`;
  }

  // Web: Tab and Enter arrive here (Shift+Enter still types a new line).
  function handleKeyPress(key: FieldKey, event: NativeSyntheticEvent<TextInputKeyPressEventData>) {
    if (Platform.OS !== "web") return;
    const e = event as WebKeyEvent;
    const pressed = e.nativeEvent.key;
    if (pressed === "Tab") {
      if (moveFocus(key, e.shiftKey ? -1 : 1)) e.preventDefault();
    } else if (pressed === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleEnter(key);
    }
  }

  // Phones: the keyboard's "next" key (web handles Enter in handleKeyPress).
  function handleSubmit(key: FieldKey) {
    if (Platform.OS !== "web") handleEnter(key);
  }
  // A deck always keeps at least one card, so the last one can't be removed.
  function deleteCard(id: number) {
    setCards((previousCards) =>
      previousCards.length <= 1 ? previousCards : previousCards.filter((card) => card.id !== id),
    );
  }
  async function completeDeck() {
    if (!handleErrors()) {
      return;
    }
    // Saving to Supabase takes a moment, so wait for it. If it fails
    // (e.g. no internet), show the message instead of leaving the page.
    try {
      // A tag typed but not yet turned into a chip is saved too.
      const id = await addDeck(deckTitle, deckDescription, cards, tagsWith(tagInput), isPublic);
      // The deck is saved, so clear the form for the next new deck.
      clearForm();
      setPreviewOrigin("library"); // a new deck's Back goes to Library
      router.push({ pathname: "/preview", params: { id } });
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : "Couldn't save the deck.",
      );
    }
  }

  function handleErrors() {
    let isValid = true;

    if (deckTitle == "") {
      setTitleError("Please enter a deck title.");
      isValid = false;
    } else {
      setTitleError("");
    }
    if (deckDescription == "") {
      setDescriptionError("Please enter a deck description.");
      isValid = false;
    } else {
      setDescriptionError("");
    }
    const hasEmptyCard = cards.some(
      (card) => card.term === "" || card.answer === "",
    );
    if (hasEmptyCard) {
      isValid = false;
    }
    if (cards.length === 0) {
      setCardCountError(
        "Please add at least one flashcard before creating the deck.",
      );
      isValid = false;
    } else {
      setCardCountError("");
    }
    setShowCardErrors(true);
    return isValid;
  }
  return (
    <PageBackground>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.deckContainer}>
          {/* Import Study Deck: fills in a deck from a .docx file. After an import
              it shows the file's name; tapping it again imports another file. */}
          <Pressable
            role="button"
            accessibilityLabel={
              importedFileName
                ? `Imported ${importedFileName}. Import another file`
                : "Import Study Deck"
            }
            onPress={() => setImporting(true)}
            style={({ pressed }) => [styles.importButton, pressed && styles.importPressed]}
          >
            {importedFileName ? (
              <>
                <DocumentIcon color={ORANGE} />
                {/* A long name is shortened in the middle, keeping the start and ".docx" */}
                <Text style={styles.importFileName} numberOfLines={1} ellipsizeMode="middle">
                  {importedFileName}
                </Text>
              </>
            ) : (
              <>
                <DownloadIcon color={ORANGE} size={20} />
                <Text style={styles.importText}>Import Study Deck</Text>
              </>
            )}
          </Pressable>
          {importNotice !== "" && (
            <Text role="status" style={styles.importNotice}>
              {importNotice}
            </Text>
          )}

          <View style={styles.field}>
            <View
              style={[
                styles.titleGroup,
                focusedField === "title" && styles.groupFocused,
                titleError !== "" && styles.groupError,
              ]}
            >
              <TextInput
                ref={(input) => setInput("title", input)}
                onKeyPress={(e) => handleKeyPress("title", e)}
                onSubmitEditing={() => handleSubmit("title")}
                returnKeyType="next"
                submitBehavior="submit"
                placeholder="Title"
                placeholderTextColor="#6D717F" // text-secondary-dark-grey
                value={deckTitle}
                onChangeText={setDeckTitle}
                onFocus={() => setFocusedField("title")}
                onBlur={() => setFocusedField(null)}
                style={styles.deckTitle}
              />
            </View>
            {titleError !== "" ? (
              <Text style={styles.errorText}>{titleError}</Text>
            ) : (
              <Text style={[styles.helperText, focusedField === "title" && styles.helperTextFocused]}>
                Add name of deck!
              </Text>
            )}
          </View>

          <View style={styles.field}>
            <View
              style={[
                styles.descriptionGroup,
                focusedField === "description" && styles.groupFocused,
                descriptionError !== "" && styles.groupError,
              ]}
            >
              <TextInput
                ref={(input) => setInput("description", input)}
                onKeyPress={(e) => handleKeyPress("description", e)}
                onSubmitEditing={() => handleSubmit("description")}
                returnKeyType="next"
                submitBehavior="submit"
                placeholder="Add a description..."
                placeholderTextColor="#6D717F" // text-secondary-dark-grey
                value={deckDescription}
                onChangeText={setDeckDescription}
                onFocus={() => setFocusedField("description")}
                onBlur={() => setFocusedField(null)}
                style={styles.deckDescription}
              />
            </View>
            {descriptionError !== "" ? (
              <Text style={styles.errorText}>{descriptionError}</Text>
            ) : (
              <Text
                style={[styles.helperText, focusedField === "description" && styles.helperTextFocused]}
              >
                Add a short description of study materials.
              </Text>
            )}
          </View>

          {/* Tags (optional): subjects or topics, e.g. "Biology". Return adds one. */}
          <View style={styles.field}>
            <View style={[styles.tagGroup, focusedField === "tag" && styles.groupFocused]}>
              <TextInput
                placeholder="Add a tag..."
                placeholderTextColor="#6D717F" // text-secondary-dark-grey
                value={tagInput}
                onChangeText={setTagInput}
                onSubmitEditing={addTag}
                submitBehavior="submit" // keep the keyboard open to add more tags
                returnKeyType="done"
                onFocus={() => setFocusedField("tag")}
                onBlur={() => setFocusedField(null)}
                style={styles.deckTag}
              />
            </View>
            <Text style={[styles.helperText, focusedField === "tag" && styles.helperTextFocused]}>
              Add a subject or topic tag...
            </Text>
            {/* Tags added so far; the X removes one */}
            {deckTags.length > 0 && (
              <View style={styles.tagList}>
                {deckTags.map((tag) => (
                  <View key={tag} style={styles.tagChip}>
                    <View style={styles.tagTextSpace}>
                      <Text style={styles.tagText}>{tag}</Text>
                    </View>
                    <Pressable
                      accessibilityLabel={`Remove tag ${tag}`}
                      onPress={() => removeTag(tag)}
                      hitSlop={8}
                    >
                      <CloseIcon color={WHITE} />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* Visible to: Everyone (on Community) or Just me */}
          <View style={styles.visibility} role="radiogroup" aria-label="Visible to">
            <Text style={styles.visibilityLabel}>Visible to</Text>
            <View style={styles.visibilityOptions}>
              {([true, false] as const).map((option) => {
                const selected = isPublic === option;
                return (
                  <Pressable
                    key={String(option)}
                    role="radio"
                    aria-checked={selected}
                    onPress={() => setIsPublic(option)}
                    style={styles.visibilityOption}
                  >
                    <RadioIcon color={ORANGE} selected={selected} />
                    <Text style={styles.visibilityText}>{option ? "Everyone" : "Just me"}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
        {cards.map((card) => (
          <View key={card.id} style={styles.card}>
            {/* Term line with its label (and error) under it */}
            <View style={styles.cardField}>
              <TextInput
                ref={(input) => setInput(`${card.id}-term`, input)}
                onKeyPress={(e) => handleKeyPress(`${card.id}-term`, e)}
                onSubmitEditing={() => handleSubmit(`${card.id}-term`)}
                returnKeyType="next"
                submitBehavior="submit"
                value={card.term}
                style={styles.term}
                onChangeText={(text) => changeCardText(card.id, "term", text)}
              />
              <Text style={styles.cardLabel}>Term</Text>
              {showCardErrors && card.term === "" && (
                <Text style={styles.errorTermDef}>Please enter a term.</Text>
              )}
            </View>
            {/* Definition line with its label (and error) under it */}
            <View style={styles.cardField}>
              <TextInput
                ref={(input) => setInput(`${card.id}-answer`, input)}
                onKeyPress={(e) => handleKeyPress(`${card.id}-answer`, e)}
                onSubmitEditing={() => handleSubmit(`${card.id}-answer`)}
                returnKeyType="next"
                submitBehavior="submit"
                value={card.answer}
                style={styles.answer}
                onChangeText={(text) => changeCardText(card.id, "answer", text)}
                multiline
              />
              <Text style={styles.cardLabel}>Definition</Text>
              {showCardErrors && card.answer === "" && (
                <Text style={styles.errorTermDef}>Please enter a definition.</Text>
              )}
            </View>
            {/* Faded and off when it's the only card left */}
            <Pressable
              onPress={() => deleteCard(card.id)}
              disabled={cards.length <= 1}
              style={[styles.deleteButton, cards.length <= 1 && styles.deleteDisabled]}
              accessibilityLabel="Delete card"
              accessibilityHint={cards.length <= 1 ? "A deck needs at least one card." : undefined}
            >
              <TrashIcon color={ORANGE} />
            </Pressable>
          </View>
        ))}
        <View style={styles.buttons}>
          <Pressable onPress={addCard} style={styles.addCardButton}>
            <Text style={styles.addCardText}>Add New Card</Text>
            <AddIcon color={ORANGE} />
          </Pressable>

          <Pressable onPress={completeDeck} style={styles.completeDeckButton}>
            <Text style={styles.buttonText}>Complete Deck</Text>
            <CheckIcon color={WHITE} />
          </Pressable>
          {cardCountError !== "" && (
            <Text style={styles.errorText}>{cardCountError}</Text>
          )}
          {saveError !== "" && <Text style={styles.errorText}>{saveError}</Text>}
        </View>
      </ScrollView>

      {/* Shown when a tab is tapped with an unfinished deck (same look as Edit Profile's popup) */}
      <Modal
        visible={pendingLeave !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPendingLeave(null)}
      >
        <View style={styles.leaveOverlay}>
          <PopupBackdrop />
          <View style={styles.leaveBox} role="alertdialog" aria-modal>
            <View style={styles.leaveTextGroup}>
              <Text style={styles.leaveTitle}>Discard this deck?</Text>
              <Text style={styles.leaveDescription}>
                You have an unfinished deck. If you leave now, it won’t be saved.
              </Text>
            </View>
            <View style={styles.leaveButtons}>
              <Pressable style={styles.keepEditingButton} onPress={() => setPendingLeave(null)}>
                <Text style={styles.keepEditingText}>Keep editing</Text>
              </Pressable>
              <Pressable style={styles.discardButton} onPress={discardAndLeave}>
                <Text style={styles.discardText}>Discard deck</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <ImportDeckSheet
        visible={importing}
        onClose={() => setImporting(false)}
        onImport={importCards}
      />
      <AddedToast message={importToast} onHide={hideImportToast} />
    </PageBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 24,
    paddingTop: 84, // no header on this tab, so keep the form below the status bar
  },
  deckContainer: {
    width: "100%",
    flexDirection: "column",
    gap: 16,
    marginBottom: 24, // + the first card's 12 marginTop = 36 between "Visible to" and the cards
  },
  // "Import Study Deck" button above Title
  importButton: {
    flexDirection: "row",
    // 40 tall in the design. minHeight instead of height, so bigger text
    // (the phone's text size setting) makes the button taller instead of cutting it off.
    minHeight: 40,
    paddingVertical: 12,
    paddingHorizontal: 16,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "stretch",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ORANGE,
    backgroundColor: "#FFF5EB",
  },
  importPressed: {
    opacity: 0.8,
  },
  // The imported file's name: same text style as "Import Study Deck", and it
  // shrinks (flexShrink) so a long name is shortened instead of overflowing.
  importFileName: {
    flexShrink: 1,
    color: ORANGE,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 16,
    includeFontPadding: false,
  },
  // "Imported 48 cards. …" under the button (same look as the hints under each field)
  importNotice: {
    marginTop: -8, // sits closer to the button than the 16 between fields
    color: "#6D717F",
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  // (Button Font/Medium) The 16 line height fits exactly inside the 40-tall
  // button's 12 + 12 padding.
  importText: {
    color: ORANGE,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 16,
    includeFontPadding: false, // Android: no extra space above the text
  },
  titleGroup: {
    flexDirection: "row",
    padding: 12,
    alignItems: "center",
    gap: 12,
    alignSelf: "stretch",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ORANGE_100,
    backgroundColor: WHITE,
  },
  deckTitle: {
    flexGrow: 1,
    flexShrink: 0,
    flexBasis: 0,
    height: 24, // the 24 line height; lineHeight on a TextInput pushes the text down and cuts it off on iOS
    padding: 0, // the box's 12px padding is the only space around the text
    textAlignVertical: "center", // Android: keep the text in the middle of the 24
    // Typography (Text Font/B1. Body): typed text black, placeholder grey
    color: TEXT_BLACK,
    fontFamily: "Inter_400Regular",
    fontSize: 16,
  },
  field: {
    gap: 8,
  },
  // While typing: orange border like Edit Profile's name box; the white background stays.
  groupFocused: {
    borderColor: ORANGE,
  },
  // Listed after groupFocused, so a red error border shows even while typing.
  groupError: {
    borderColor: ERROR_RED,
  },
  // Text under each box (Text Font/B3. Body)
  helperText: {
    color: "#6D717F",
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  // Helper text turns orange with its box while typing
  helperTextFocused: {
    color: ORANGE,
  },
  descriptionGroup: {
    flexDirection: "row",
    padding: 12,
    alignItems: "center",
    gap: 12,
    alignSelf: "stretch",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ORANGE_100,
    backgroundColor: WHITE,
  },
  // Tag box: same as the title and description boxes
  tagGroup: {
    flexDirection: "row",
    padding: 12,
    alignItems: "center",
    gap: 12,
    alignSelf: "stretch",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ORANGE_100,
    backgroundColor: WHITE,
  },
  deckTag: {
    flexGrow: 1,
    flexShrink: 0,
    flexBasis: 0,
    height: 24, // the 24 line height; lineHeight on a TextInput pushes the text down and cuts it off on iOS
    padding: 0, // the box's 12px padding is the only space around the text
    textAlignVertical: "center", // Android: keep the text in the middle of the 24
    // Typography (Text Font/B1. Body): typed text black, placeholder grey
    color: TEXT_BLACK,
    fontFamily: "Inter_400Regular",
    fontSize: 16,
  },
  // The added tags, wrapping onto more lines when there are many
  tagList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  // One orange tag chip: text, then the X
  // 24 tall: 4 + the 16 text line + 4 (grows instead of cutting text off)
  tagChip: {
    flexDirection: "row",
    minHeight: 24,
    paddingVertical: 4,
    paddingHorizontal: 8,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 8, // radius-xs
    backgroundColor: ORANGE,
  },
  // Space around the tag's text
  tagTextSpace: {
    paddingHorizontal: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  // Tag text. A 16 line height leaves room for letters like "g" and "y" below the line.
  tagText: {
    color: WHITE,
    fontFamily: "Inter_500Medium",
    fontSize: 12,
    lineHeight: 16,
  },
  // "Visible to" with its two choices underneath
  visibility: {
    alignSelf: "stretch", // width: 350px → full width inside the page padding
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 16,
  },
  // "Visible to" (Text Font/B4. Body, bold)
  visibilityLabel: {
    color: TEXT_BLACK,
    fontFamily: "Inter_700Bold",
    fontSize: 14,
    lineHeight: 20,
  },
  // Everyone and Just me, side by side
  visibilityOptions: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 16,
  },
  // One choice: circle, then its text
  visibilityOption: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  // "Everyone" / "Just me" (Text Font/B1. Body)
  visibilityText: {
    color: TEXT_BLACK,
    fontFamily: "Inter_400Regular",
    fontSize: 16,
    lineHeight: 24,
  },
  deckDescription: {
    flexGrow: 1,
    flexShrink: 0,
    flexBasis: 0,
    height: 24, // the 24 line height; lineHeight on a TextInput pushes the text down and cuts it off on iOS
    padding: 0, // the box's 12px padding is the only space around the text
    textAlignVertical: "center", // Android: keep the text in the middle of the 24
    // Typography (Text Font/B1. Body): typed text black, placeholder grey
    color: TEXT_BLACK,
    fontFamily: "Inter_400Regular",
    fontSize: 16,
  },
  // Card styles match editdeck.tsx
  card: {
    width: "100%", // width: 345px → full width inside the page padding
    flexDirection: "column",
    padding: 12,
    justifyContent: "center",
    alignItems: "center",
    gap: 10, // between the term, the definition and the trash button
    marginTop: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: ORANGE_100,
    backgroundColor: WHITE,
  },
  // Term or definition with its label: full width, so the card's centering
  // doesn't shrink the line or center the label
  cardField: {
    alignSelf: "stretch",
  },
  term: {
    height: 27,
    alignSelf: "stretch",
    paddingVertical: 0, // padding would cut off the text in a 27-tall box
    textAlignVertical: "center", // Android: keep the text in the middle (iOS already does)
    borderBottomWidth: 1,
    borderBottomColor: ORANGE_100,
    color: TEXT_BLACK,
    fontFamily: "Inter_400Regular",
    fontSize: 16,
  },
  answer: {
    minHeight: 27, // grows for long definitions, since this input is multiline
    alignSelf: "stretch",
    // A multi-line box puts the text at the top with extra space on iOS (cutting
    // it off at 27 tall); zero padding plus centering keeps one line in the middle.
    paddingTop: 0,
    paddingBottom: 0,
    textAlignVertical: "center",
    // (the card's 10 gap is the space above it now)
    borderBottomWidth: 1,
    borderBottomColor: ORANGE_100,
    color: TEXT_BLACK,
    fontFamily: "Inter_400Regular",
    fontSize: 16,
  },
  cardLabel: {
    marginTop: 4,
    color: TEXT_BLACK,
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    lineHeight: 16,
  },
  addCardButton: {
    flexDirection: "row",
    minHeight: 40,
    paddingVertical: 10.5, // 12 minus the 1.5 border (React Native counts borders in the height)
    paddingHorizontal: 16,
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ORANGE,
  },
  completeDeckButton: {
    flexDirection: "row",
    minHeight: 40,
    paddingVertical: 10.5, // 12 minus the 1.5 border (React Native counts borders in the height)
    paddingHorizontal: 16,
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ORANGE,
    backgroundColor: ORANGE,
  },
  deleteButton: {
    alignSelf: "center",
    height: 24,
    padding: 2.5, // Figma's 4, minus the 1.5 border (React Native counts the border in the size)
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: ORANGE,
    // (the card's 10 gap is the space above it now)
  },
  // Trash button on the only card left
  deleteDisabled: {
    opacity: 0.4,
  },
  buttons: {
    flex: 1,
    gap: 16,
    alignItems: "center",
    marginTop: 28,
  },
  buttonText: {
    color: WHITE,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 16,
  },
  addCardText: {
    color: ORANGE,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 16,
  },
  errorText: {
    marginBottom: 5,
    color: ERROR_RED,
  },
  errorTermDef: {
    marginTop: 5,
    color: ERROR_RED,
  },
  // ─── "Discard this deck?" popup (same styles as Edit Profile's "Save changes?") ───
  // Dark see-through layer behind the popup
  leaveOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  leaveBox: {
    width: "100%", // same width as the page's content: the overlay has the page's 24px side padding
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 20,
    paddingVertical: 28,
    paddingHorizontal: 24,
    borderRadius: 16,
    backgroundColor: WHITE,
    boxShadow: "0 8px 32px 0 rgba(19, 25, 39, 0.19)",
  },
  leaveTextGroup: {
    alignSelf: "stretch",
    gap: 8,
  },
  leaveTitle: {
    alignSelf: "stretch",
    color: TEXT_BLACK,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 24,
  },
  leaveDescription: {
    alignSelf: "stretch",
    color: "#6D717F",
    textAlign: "center",
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  leaveButtons: {
    alignSelf: "stretch",
    gap: 12,
  },
  // Keep editing: solid orange (the main choice)
  keepEditingButton: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "stretch",
    borderRadius: 12,
    backgroundColor: ORANGE,
  },
  keepEditingText: {
    color: WHITE,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 20,
  },
  // Discard deck: orange outline
  discardButton: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "stretch",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ORANGE,
    backgroundColor: WHITE,
  },
  discardText: {
    color: ORANGE,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 20,
  },
});
