import { UploadIcon } from "@/components/Icons";
import {
  ERROR_RED,
  ORANGE,
  ORANGE_100,
  TEXT_BLACK,
  TEXT_GREY,
  WHITE,
} from "@/constants/theme";
import {
  DOCX_MIME,
  importDocx,
  READ_ERROR,
  type ImportResult,
} from "@/utils/importDeck";
import * as DocumentPicker from "expo-document-picker";
import PopupBackdrop from "@/components/PopupBackdrop";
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
import { useSafeAreaInsets } from "react-native-safe-area-context";

const GREY_500 = "#6D717F"; // text-secondary

// The example in "How to Format Your File for Accuracy".
const FORMAT_EXAMPLE = [
  "1. Variable - A symbol for a value",
  "2. Equation - A statement of equality",
];

// A file that was read: its name and the cards found in it.
type Picked = { name: string; result: ImportResult };

// How many unreadable lines are listed before "…and 3 more".
const MAX_LISTED = 5;

// A long line, shortened so the list stays readable.
function shorten(text: string, max = 40) {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

// "Import Study Deck" sheet that slides up over Create New Deck.
// Upload File picks a .docx and reads it right away, so the user sees how many
// flashcards were found (or what's wrong) before importing. Import Study Deck
// hands the cards to Create New Deck (onImport), which fills in the form.
export default function ImportDeckSheet({
  visible,
  onClose,
  onImport,
}: {
  visible: boolean;
  onClose: () => void;
  onImport: (result: ImportResult, fileName: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const [picked, setPicked] = useState<Picked | null>(null);
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState("");

  // Closing starts fresh next time.
  function close() {
    if (reading) return; // let the file finish reading first
    setPicked(null);
    setProblem("");
    onClose();
  }

  async function chooseFile() {
    if (reading) return;
    setProblem("");
    try {
      const choice = await DocumentPicker.getDocumentAsync({
        type: DOCX_MIME,
        copyToCacheDirectory: true, // so the app can read it
      });
      if (choice.canceled) return; // keep whatever was picked before
      const asset = choice.assets[0];
      setReading(true);
      setPicked({ name: asset.name, result: await importDocx(asset) });
    } catch (error) {
      setPicked(null);
      setProblem(
        error instanceof Error && error.message ? error.message : READ_ERROR,
      );
    } finally {
      setReading(false);
    }
  }

  function importCards() {
    if (!picked) return;
    onImport(picked.result, picked.name);
    setPicked(null);
    setProblem("");
  }

  const found = picked?.result.cards.length ?? 0;
  const skipped = picked?.result.skipped ?? 0;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={close}
    >
      <View style={styles.overlay}>
        {/* Tapping the blurred page behind the sheet closes it */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={close}
          accessibilityLabel="Close Import Study Deck"
        >
          <PopupBackdrop />
        </Pressable>

        <View
          style={[styles.sheet, { paddingBottom: 24 + insets.bottom }]}
          role="dialog"
          aria-modal
          aria-label="Import Study Deck"
        >
          <View style={styles.grabber} />

          {/* Scrolls if the content is taller than the screen (e.g. a long list
              of lines that couldn't be read, or large text sizes). */}
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <Text role="heading" style={styles.title}>
              Import Study Deck
            </Text>

            {/* Upload File + what was found in the file (or Accepted files) */}
            <View style={styles.uploadGroup}>
              <Pressable
                role="button"
                onPress={chooseFile}
                disabled={reading}
                style={({ pressed }) => [
                  styles.uploadButton,
                  pressed && styles.pressed,
                ]}
              >
                {reading ? (
                  <ActivityIndicator color={ORANGE} size="small" />
                ) : (
                  <>
                    <UploadIcon color={ORANGE} />
                    <Text style={styles.uploadText}>
                      {picked ? "Choose a Different File" : "Upload File"}
                    </Text>
                  </>
                )}
              </Pressable>

              {problem !== "" ? (
                <Text role="alert" style={styles.problemText}>
                  {problem}
                </Text>
              ) : picked ? (
                <View role="status" style={styles.pickedInfo}>
                  <Text style={styles.fileName}>{picked.name}</Text>
                  <Text style={styles.helpText}>
                    {found} {found === 1 ? "flashcard" : "flashcards"} found
                  </Text>
                  {/* Lines that couldn't be read, so the user can find and fix them.
                    They can still import the cards that were found. */}
                  {skipped > 0 && (
                    <View style={styles.skippedList}>
                      <Text style={styles.problemText}>
                        <Text style={styles.problemBold}>
                          {skipped}{" "}
                          {skipped === 1 ? "line couldn’t" : "lines couldn’t"}{" "}
                          be read.
                        </Text>{" "}
                        Each needs a term, then “ - ”, then a definition:
                      </Text>
                      {picked.result.skippedLines
                        .slice(0, MAX_LISTED)
                        .map(({ line, text }) => (
                          <Text key={line} style={styles.problemText}>
                            • Line {line}: “{shorten(text)}”
                          </Text>
                        ))}
                      {skipped > MAX_LISTED && (
                        <Text style={styles.problemText}>
                          …and {skipped - MAX_LISTED} more
                        </Text>
                      )}
                    </View>
                  )}
                </View>
              ) : (
                <Text style={styles.helpText}>Accepted files: DOCX</Text>
              )}
            </View>

            <Text role="heading" style={styles.formatTitle}>
              How to Format Your File for Accuracy
            </Text>

            <View style={styles.formatBox}>
              <Text style={styles.formatRule}>
                #. Term - Definition (Per line)
              </Text>
              <View>
                <Text style={styles.formatExample}>Example:</Text>
                {FORMAT_EXAMPLE.map((line) => (
                  <Text
                    key={line}
                    style={[styles.formatExample, styles.formatExampleLine]}
                  >
                    {line}
                  </Text>
                ))}
              </View>
            </View>

            <Text style={styles.helpText}>
              Put each flashcard on its own numbered line, with a dash and a
              space on each side between the term and its definition.
            </Text>

            {/* Preview: every card found in the file, so the user can check them
                before importing. Scrolls on its own when there are many. */}
            {found > 0 && picked && (
              <>
                <Text role="heading" style={styles.formatTitle}>
                  Preview
                </Text>
                <ScrollView
                  style={styles.previewBox}
                  contentContainerStyle={styles.previewList}
                  nestedScrollEnabled // lets it scroll inside the sheet on Android
                  accessibilityLabel={`Preview of ${found} ${found === 1 ? "flashcard" : "flashcards"}`}
                >
                  {picked.result.cards.map((card, index) => (
                    <View key={index} style={styles.previewCard}>
                      <Text style={styles.previewNumber}>{index + 1}</Text>
                      <View style={styles.previewText}>
                        <Text style={styles.previewTerm}>{card.term}</Text>
                        <Text style={styles.previewDefinition}>{card.answer}</Text>
                      </View>
                    </View>
                  ))}
                </ScrollView>
              </>
            )}

            <Pressable
              role="button"
              disabled={!picked || reading}
              onPress={importCards}
              style={({ pressed }) => [
                styles.importButton,
                (!picked || reading) && styles.importButtonDisabled,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.importText}>Import Study Deck</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  // The sheet: padding 24, rounded top corners. Never taller than most of the
  // screen; its content scrolls instead.
  sheet: {
    width: "100%",
    maxHeight: "92%",
    padding: 24,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: "#FFF5EB",
  },
  scroll: {
    flexGrow: 0, // only as tall as its content
  },
  // column, gap 12
  content: {
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 12,
  },
  // The handle at the top
  grabber: {
    alignSelf: "center",
    width: 134,
    height: 5,
    borderRadius: 3,
    backgroundColor: GREY_500,
    marginTop: -4,
    marginBottom: 20, // same space to the title as before (8 + the 12 gap)
  },
  title: {
    color: TEXT_BLACK,
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    lineHeight: 20,
  },
  // Upload File and "Accepted files: DOCX"
  uploadGroup: {
    flexDirection: "column",
    alignItems: "flex-start",
    alignSelf: "stretch",
    gap: 8,
  },
  // Same look as Create New Deck's Import Study Deck button
  uploadButton: {
    flexDirection: "row",
    minHeight: 40, // grows instead of cutting off larger text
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
  // (Button Font/Medium, like Import Study Deck) 16 fits the 40-tall button
  uploadText: {
    color: ORANGE,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 16,
    includeFontPadding: false,
  },
  // "Accepted files: DOCX", the cards found, and the format hint
  helpText: {
    alignSelf: "stretch",
    color: GREY_500,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  // The file name, cards found, and any unreadable lines
  pickedInfo: {
    alignSelf: "stretch",
    gap: 4,
  },
  skippedList: {
    marginTop: 4,
    gap: 2,
  },
  problemBold: {
    fontFamily: "Inter_700Bold",
  },
  // The picked file's name
  fileName: {
    color: TEXT_BLACK,
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 20,
  },
  // Can't read the file, or no flashcards in it
  problemText: {
    alignSelf: "stretch",
    color: ERROR_RED,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  // "How to Format Your File for Accuracy"
  formatTitle: {
    marginTop: 16, // a bigger break before this section
    color: TEXT_BLACK,
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    lineHeight: 20,
  },
  // The example box. 120 tall (its text needs 96); minHeight so
  // larger text sizes make it taller instead of cutting the text off.
  formatBox: {
    minHeight: 120,
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "flex-start",
    alignSelf: "stretch",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ORANGE_100,
    backgroundColor: "#F9FAFB",
  },
  // "#. Term - Definition (Per line)" (Button Font/Medium, Grey-800)
  formatRule: {
    color: "#212936",
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 16,
  },
  // "Example:" and the two example lines (Button Font/Medium, Grey-400)
  formatExample: {
    color: TEXT_GREY,
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 16,
  },
  formatExampleLine: {
    paddingLeft: 4, // the numbered lines sit slightly in from "Example:"
  },
  // The preview's box: same border and fill as the example box. About 3 cards
  // tall, then it scrolls, so the Import button stays close by.
  previewBox: {
    alignSelf: "stretch",
    maxHeight: 264,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ORANGE_100,
    backgroundColor: "#F9FAFB",
  },
  previewList: {
    gap: 8,
    padding: 10.5, // 12, minus the 1.5 border
  },
  // One card: its number, then the term with the definition under it
  previewCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 10.5,
    paddingHorizontal: 12.5,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: ORANGE_100,
    backgroundColor: WHITE,
  },
  previewNumber: {
    minWidth: 16,
    color: ORANGE,
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 20,
  },
  previewText: {
    flex: 1,
    gap: 2,
  },
  previewTerm: {
    color: TEXT_BLACK,
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 20,
  },
  previewDefinition: {
    color: GREY_500,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  // Bottom button: grey until a file with flashcards is read, then orange
  importButton: {
    minHeight: 40,
    paddingVertical: 12,
    paddingHorizontal: 16,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "stretch",
    borderRadius: 12,
    backgroundColor: ORANGE,
  },
  importButtonDisabled: {
    backgroundColor: TEXT_GREY,
  },
  importText: {
    color: WHITE,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 16,
    includeFontPadding: false,
  },
  pressed: {
    opacity: 0.8,
  },
});
