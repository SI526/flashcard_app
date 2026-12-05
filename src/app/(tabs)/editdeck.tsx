import {
  AddIcon,
  CheckLargeIcon,
  CloseIcon,
  CloseLargeIcon,
  RadioIcon,
  TrashIcon,
} from "@/components/Icons";
import PageBackground from "@/components/PageBackground";
import PopupBackdrop from "@/components/PopupBackdrop";
import {
    ERROR_RED,
    ORANGE,
    ORANGE_100,
    TEXT_BLACK,
    WHITE,
} from "@/constants/theme";
import { type Card, useDecks } from "@/store/decks";
import { setLeaveGuard } from "@/utils/leaveGuard";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

export default function EditDeck() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getDeck, addCard, updateCard, deleteCard, updateDeck, updateVisibility } =
    useDecks();
  const deck = getDeck(id);
  // A copy of the deck to edit on this page. The check button saves it to Supabase.
  const [title, setTitle] = useState(deck?.title ?? "");
  const [description, setDescription] = useState(deck?.description ?? "");
  const [isPublic, setIsPublic] = useState(deck?.isPublic ?? false);
  // Subject or topic tags (like Create New Deck). `tagInput` is what's being
  // typed in the tag box; pressing return turns it into a tag chip.
  const [deckTags, setDeckTags] = useState<string[]>(deck?.tags ?? []);
  const [tagInput, setTagInput] = useState("");
  const [cards, setCards] = useState<Card[]>(deck?.cards ?? []);
  const [loadedId, setLoadedId] = useState(id);
  const [loadedDeck, setLoadedDeck] = useState(deck);
  const [showCardErrors, setShowCardErrors] = useState(false);
  const [titleError, setTitleError] = useState("");
  const [descriptionError, setDescriptionError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  // Which box is being typed in, for the orange border (like Create New Deck).
  const [focusedField, setFocusedField] = useState<"title" | "description" | "tag" | null>(
    null,
  );
  // Content has scrolled under the top bar, which then shows its shadow.
  const [scrolled, setScrolled] = useState(false);
  // A tab tapped while there are unsaved edits: the tab switch to finish if they
  // choose to discard (like Create New Deck).
  const [pendingLeave, setPendingLeave] = useState<(() => void) | null>(null);

  // Tabs stay alive in the background, so start over when a different deck opens or
  // it changes elsewhere (e.g. a card edited in Study). Not during a save or after a
  // failed one, so unsaved edits stay on screen to try again.
  if (!isSaving && saveError === "" && (id !== loadedId || deck !== loadedDeck)) {
    setLoadedId(id);
    setLoadedDeck(deck);
    setTitle(deck?.title ?? "");
    setDescription(deck?.description ?? "");
    setIsPublic(deck?.isPublic ?? false);
    setDeckTags(deck?.tags ?? []);
    setTagInput("");
    setCards(deck?.cards ?? []);
    setShowCardErrors(false);
    setTitleError("");
    setDescriptionError("");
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

  const tagsChanged =
    !!deck &&
    (tagInput.trim() !== "" ||
      deckTags.length !== deck.tags.length ||
      deckTags.some((tag, index) => tag !== deck.tags[index]));

  // Anything different from the saved deck, so X only asks when there's something to lose.
  const hasChanges =
    !!deck &&
    (title !== deck.title ||
      description !== deck.description ||
      tagsChanged ||
      isPublic !== deck.isPublic ||
      cards.length !== deck.cards.length ||
      cards.some((card, index) => {
        const saved = deck.cards[index];
        return !saved || saved.id !== card.id || saved.term !== card.term || saved.answer !== card.answer;
      }));

  // While there are unsaved edits, the tab bar asks this page before leaving it,
  // which shows the discard popup instead of leaving right away.
  useEffect(() => {
    if (!hasChanges || isSaving) return;
    return setLeaveGuard("editdeck", (leave) => {
      setPendingLeave(() => leave); // a function in state needs the () => wrapper
      return true;
    });
  }, [hasChanges, isSaving]);

  function changeCardText(
    cardId: string,
    field: "term" | "answer",
    text: string,
  ) {
    setCards((previousCards) =>
      previousCards.map((card) =>
        card.id === cardId ? { ...card, [field]: text } : card,
      ),
    );
  }
  function addNewCard() {
    setCards((previousCards) => [
      ...previousCards,
      { id: `new-${Date.now()}`, term: "", answer: "", starred: false },
    ]);
  }
  // A deck always keeps at least one card, so the last one can't be removed
  // (add another first, or delete the whole deck).
  function removeCard(cardId: string) {
    setCards((previousCards) =>
      previousCards.length <= 1
        ? previousCards
        : previousCards.filter((card) => card.id !== cardId),
    );
  }

  // The check button: saves the title, description, tags, visibility and cards to
  // Supabase, then goes back to Preview. Empty fields show their errors instead.
  async function editingCard() {
    if (!deck) return;
    setSaveError("");
    setShowCardErrors(true);
    const newTitle = title.trim();
    const newDescription = description.trim();
    setTitleError(newTitle === "" ? "Please enter a deck title." : "");
    setDescriptionError(newDescription === "" ? "Please enter a deck description." : "");
    if (cards.length === 0) {
      setSaveError("Please add at least one flashcard before finishing.");
      return;
    }
    if (
      newTitle === "" ||
      newDescription === "" ||
      cards.some((card) => card.term === "" || card.answer === "")
    ) {
      return;
    }

    setIsSaving(true);
    try {
      // A tag typed but not yet turned into a chip is saved too.
      if (newTitle !== deck.title || newDescription !== deck.description || tagsChanged) {
        const tags = tagsWith(tagInput);
        await updateDeck(id, { title: newTitle, description: newDescription, tags });
        setDeckTags(tags);
        setTagInput("");
      }
      if (isPublic !== deck.isPublic) await updateVisibility(id, isPublic);
      for (const card of cards) {
        const savedCard = deck.cards.find((saved) => saved.id === card.id);
        const { term, answer } = card;
        if (!savedCard) {
          const newId = await addCard(id, { term, answer });
          // Keep the real id, so trying again after a failure can't add it twice.
          setCards((previousCards) =>
            previousCards.map((previous) =>
              previous.id === card.id ? { ...previous, id: newId } : previous,
            ),
          );
        } else if (savedCard.term !== term || savedCard.answer !== answer) {
          await updateCard(id, card.id, { term, answer });
        }
      }
      // Delete last, so a failed save can't leave the deck with no cards.
      for (const savedCard of deck.cards) {
        if (!cards.some((card) => card.id === savedCard.id)) {
          await deleteCard(id, savedCard.id);
        }
      }
      router.navigate({ pathname: "/preview", params: { id } });
    } catch {
      setSaveError("We couldn’t save your changes. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  // Puts the form back to the saved deck.
  function resetForm() {
    setTitle(deck?.title ?? "");
    setDescription(deck?.description ?? "");
    setIsPublic(deck?.isPublic ?? false);
    setDeckTags(deck?.tags ?? []);
    setTagInput("");
    setCards(deck?.cards ?? []);
    setShowCardErrors(false);
    setTitleError("");
    setDescriptionError("");
    setSaveError("");
  }

  // Throws away unsaved edits and goes back to Preview, with the More menu
  // open again (`options` is new each time, so Preview reopens it every time).
  function cancel() {
    setConfirmingCancel(false);
    resetForm();
    router.navigate({ pathname: "/preview", params: { id, options: String(Date.now()) } });
  }

  // X: asks first only if something was changed.
  function close() {
    if (hasChanges) setConfirmingCancel(true);
    else cancel();
  }

  // "Yes, discard changes": after X, back to Preview; after tapping a tab, on to that tab.
  function discard() {
    const leave = pendingLeave;
    if (leave) {
      setPendingLeave(null);
      resetForm();
      leave();
    } else {
      cancel();
    }
  }

  // "Cancel": closes the popup and stays on this page with the edits.
  function keepEditing() {
    setConfirmingCancel(false);
    setPendingLeave(null);
  }

  if (!deck) return <Text>Deck not found</Text>;

  return (
    <PageBackground>
      {/* X (cancel) on the left, check (save) on the right. The shadow shows only
          once the page has scrolled under the bar. */}
      <View style={[styles.topBar, scrolled && styles.topBarShadow]}>
        <Pressable
          role="button"
          accessibilityLabel="Cancel editing"
          onPress={close}
          disabled={isSaving}
          style={({ pressed }) => [styles.circleButton, pressed && styles.pressed]}
        >
          <CloseLargeIcon color={TEXT_BLACK} />
        </Pressable>
        <Pressable
          role="button"
          accessibilityLabel="Save changes"
          onPress={editingCard}
          disabled={isSaving}
          aria-busy={isSaving}
          style={({ pressed }) => [
            styles.circleButton,
            pressed && styles.pressed,
            isSaving && styles.buttonDisabled,
          ]}
        >
          <CheckLargeIcon color={TEXT_BLACK} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        // iOS: makes room for the keyboard and scrolls the box being typed in
        // (e.g. a card at the bottom) up above it
        automaticallyAdjustKeyboardInsets
        onScroll={(event) => setScrolled(event.nativeEvent.contentOffset.y > 0)}
        scrollEventThrottle={16}
      >
        {/* Title, description and Visible to, styled like Create New Deck */}
        <View style={styles.deckFields}>
          <View style={styles.field}>
            <View
              style={[
                styles.inputGroup,
                focusedField === "title" && styles.groupFocused,
                titleError !== "" && styles.groupError,
              ]}
            >
              <TextInput
                placeholder="Title"
                placeholderTextColor="#6D717F"
                value={title}
                onChangeText={(text) => {
                  setTitle(text);
                  setTitleError("");
                }}
                onFocus={() => setFocusedField("title")}
                onBlur={() => setFocusedField(null)}
                accessibilityLabel="Deck title"
                style={styles.input}
              />
            </View>
            {titleError !== "" ? (
              <Text style={styles.fieldError}>{titleError}</Text>
            ) : (
              <Text style={[styles.helperText, focusedField === "title" && styles.helperTextFocused]}>
                Add name of deck!
              </Text>
            )}
          </View>

          <View style={styles.field}>
            <View
              style={[
                styles.inputGroup,
                focusedField === "description" && styles.groupFocused,
                descriptionError !== "" && styles.groupError,
              ]}
            >
              <TextInput
                placeholder="Add a description..."
                placeholderTextColor="#6D717F"
                value={description}
                onChangeText={(text) => {
                  setDescription(text);
                  setDescriptionError("");
                }}
                onFocus={() => setFocusedField("description")}
                onBlur={() => setFocusedField(null)}
                accessibilityLabel="Deck description"
                style={styles.input}
              />
            </View>
            {descriptionError !== "" ? (
              <Text style={styles.fieldError}>{descriptionError}</Text>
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
            <View style={[styles.inputGroup, focusedField === "tag" && styles.groupFocused]}>
              <TextInput
                placeholder="Add a tag..."
                placeholderTextColor="#6D717F"
                value={tagInput}
                onChangeText={setTagInput}
                onSubmitEditing={addTag}
                submitBehavior="submit" // keep the keyboard open to add more tags
                returnKeyType="done"
                onFocus={() => setFocusedField("tag")}
                onBlur={() => setFocusedField(null)}
                accessibilityLabel="Add a tag"
                style={styles.input}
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
                value={card.term}
                style={styles.term}
                onChangeText={(text) => changeCardText(card.id, "term", text)}
                accessibilityLabel="Term"
              />
              <Text style={styles.cardLabel}>Term</Text>
              {showCardErrors && card.term === "" && (
                <Text style={styles.errorTermDef}>Please enter a term.</Text>
              )}
            </View>
            {/* Definition line with its label (and error) under it */}
            <View style={styles.cardField}>
              <TextInput
                value={card.answer}
                style={styles.answer}
                onChangeText={(text) => changeCardText(card.id, "answer", text)}
                multiline
                accessibilityLabel="Definition"
              />
              <Text style={styles.cardLabel}>Definition</Text>
              {showCardErrors && card.answer === "" && (
                <Text style={styles.errorTermDef}>Please enter a definition.</Text>
              )}
            </View>
            {/* Faded and off when it's the only card left */}
            <Pressable
              onPress={() => removeCard(card.id)}
              disabled={cards.length <= 1}
              style={[styles.deleteButton, cards.length <= 1 && styles.deleteDisabled]}
              accessibilityLabel="Delete card"
              accessibilityHint={cards.length <= 1 ? "A deck needs at least one card." : undefined}
            >
              <TrashIcon color={ORANGE} />
            </Pressable>
          </View>
        ))}

        <Pressable
          role="button"
          onPress={addNewCard}
          style={({ pressed }) => [styles.addCardButton, pressed && styles.pressed]}
        >
          <Text style={styles.addCardText}>Add New Card</Text>
          <AddIcon color={WHITE} />
        </Pressable>
        {saveError !== "" && (
          <Text role="alert" style={styles.errorText}>
            {saveError}
          </Text>
        )}
      </ScrollView>

      <Modal
        visible={confirmingCancel || pendingLeave !== null}
        transparent
        animationType="fade"
        onRequestClose={keepEditing}
      >
        <View style={styles.cancelOverlay}>
          <PopupBackdrop />
          <View style={styles.cancelBox} role="alertdialog" aria-modal>
            <Text style={styles.cancelTitle}>
              Are you sure you want to discard changes?
            </Text>
            <Pressable
              role="button"
              style={({ pressed }) => [styles.discardButton, pressed && styles.pressed]}
              onPress={discard}
            >
              <Text style={styles.discardText}>Yes, discard changes</Text>
            </Pressable>
            <Pressable
              role="button"
              style={({ pressed }) => [styles.keepEditingButton, pressed && styles.pressed]}
              onPress={keepEditing}
            >
              <Text style={styles.keepEditingText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </PageBackground>
  );
}

const styles = StyleSheet.create({
  // padding: 60px 48px 24px 48px; X and check at opposite ends. Stays at the top
  // while the page scrolls under it.
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 60,
    paddingHorizontal: 48,
    paddingBottom: 24,
    backgroundColor: "#FFF5EB", // Primary-50
    zIndex: 1,
  },
  topBarShadow: {
    boxShadow: "0 2px 8px 0 rgba(19, 25, 39, 0.10)",
  },
  // Same 38px grey circle as Deck Preview's Back and More buttons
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
  pressed: {
    opacity: 0.8,
  },
  container: {
    flexGrow: 1, // not flex: 1, which would stop long decks from scrolling
    padding: 24,
    paddingBottom: 48,
  },
  // Title, description and Visible to: column, gap 16, full width
  deckFields: {
    flexDirection: "column",
    alignItems: "flex-start",
    alignSelf: "stretch",
    gap: 16,
    marginBottom: 24, // + the first card's 12 marginTop = 36 above the cards, like Create
  },
  // ─── From Create New Deck ───
  field: {
    alignSelf: "stretch",
    gap: 8,
  },
  inputGroup: {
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
  groupFocused: {
    borderColor: ORANGE,
  },
  groupError: {
    borderColor: ERROR_RED,
  },
  input: {
    flexGrow: 1,
    flexShrink: 0,
    flexBasis: 0,
    height: 24, // the 24 line height; lineHeight on a TextInput cuts the text off on iOS
    padding: 0, // the box's 12px padding is the only space around the text
    textAlignVertical: "center", // Android: keep the text in the middle of the 24
    includeFontPadding: false,
    color: TEXT_BLACK,
    fontFamily: "Inter_400Regular",
    fontSize: 16,
  },
  helperText: {
    color: "#6D717F",
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  helperTextFocused: {
    color: ORANGE,
  },
  fieldError: {
    color: ERROR_RED,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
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
  visibility: {
    alignSelf: "stretch",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 16,
  },
  visibilityLabel: {
    color: TEXT_BLACK,
    fontFamily: "Inter_700Bold",
    fontSize: 14,
    lineHeight: 20,
  },
  visibilityOptions: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 16,
  },
  visibilityOption: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  visibilityText: {
    color: TEXT_BLACK,
    fontFamily: "Inter_400Regular",
    fontSize: 16,
    lineHeight: 24,
  },
  card: {
    width: "100%",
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
  cardField: {
    alignSelf: "stretch",
  },
  term: {
    height: 27,
    alignSelf: "stretch",
    paddingVertical: 0, // padding would cut off the text in a 27-tall box
    textAlignVertical: "center",
    borderBottomWidth: 1,
    borderBottomColor: ORANGE_100,
    color: TEXT_BLACK,
    fontFamily: "Inter_400Regular",
    fontSize: 16,
  },
  answer: {
    minHeight: 27, // grows for long definitions, since this input is multiline
    alignSelf: "stretch",
    paddingTop: 0,
    paddingBottom: 0,
    textAlignVertical: "center",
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
  errorTermDef: {
    marginTop: 5,
    color: ERROR_RED,
  },
  // Trash button on the only card left
  deleteDisabled: {
    opacity: 0.4,
  },
  deleteButton: {
    alignSelf: "center",
    height: 24,
    padding: 2.5, // 4, minus the 1.5 border (React Native counts the border in the size)
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: ORANGE,
  },
  // Filled orange, centered under the cards
  addCardButton: {
    alignSelf: "center",
    flexDirection: "row",
    minHeight: 40,
    paddingVertical: 12,
    paddingHorizontal: 16,
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    marginTop: 36,
    borderRadius: 12,
    backgroundColor: ORANGE,
  },
  addCardText: {
    color: WHITE,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 16,
  },
  buttonDisabled: {
    opacity: 0.5, // faded while saving
  },
  errorText: {
    marginTop: 16,
    color: ERROR_RED,
    textAlign: "center",
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  // The dimmed layer covering the whole screen behind the cancel box
  cancelOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 21,
  },
  // The box holding the question and the two buttons
  cancelBox: {
    width: "100%",
    maxWidth: 350,
    padding: 24,
    alignItems: "flex-start",
    gap: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#F3F4F6",
    backgroundColor: "#F9FAFB",
  },
  cancelTitle: {
    alignSelf: "stretch",
    color: TEXT_BLACK,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 24,
  },
  // "Yes, discard changes": filled orange; height 48, padding 14px 20px
  discardButton: {
    minHeight: 48,
    paddingVertical: 14,
    paddingHorizontal: 20,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "stretch",
    borderRadius: 12,
    backgroundColor: ORANGE,
  },
  discardText: {
    color: WHITE,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 20,
  },
  // "Cancel": orange text, no fill or border; height 48, padding 14px 20px, radius 12
  keepEditingButton: {
    minHeight: 48,
    paddingVertical: 14,
    paddingHorizontal: 20,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "stretch",
    borderRadius: 12,
  },
  keepEditingText: {
    color: ORANGE,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 20,
  },
});
