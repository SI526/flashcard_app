import {
  CloseLargeIcon,
  MenuInfoIcon,
  MenuPencilIcon,
  MenuRestartIcon,
  MenuTrashIcon,
  RadioIcon,
} from "@/components/Icons";
import PageBackground from "@/components/PageBackground";
import { ERROR_RED, ORANGE, TEXT_BLACK, WHITE } from "@/constants/theme";
import { type Deck, useDecks } from "@/store/decks";
import PopupBackdrop from "@/components/PopupBackdrop";
import { type ReactNode, useState } from "react";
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

type DeckOptionsProps = {
  // The deck these options are for (Set info shows its details).
  deck: Deck;
  visible: boolean;
  onClose: () => void;
  // Edit deck: opens the page for editing the deck's terms and definitions.
  onEdit: () => void;
  // Clears this deck's study progress. Throws if that fails, so the dialog can
  // say so and stay open.
  onReset: () => Promise<void>;
  // Deletes the deck. Throws if that fails, so the dialog can say so and stay open.
  onDelete: () => Promise<void>;
};

// The two questions asked before changing anything.
const CONFIRMATIONS = {
  reset: {
    title: "Are you sure you want to reset your progress?",
    text: "Resetting your progress will set your deck to Not Started. You can’t undo this action.",
    button: "Reset progress",
    busyLabel: "Resetting progress",
    failed: "We couldn’t reset your progress. Please try again.",
  },
  delete: {
    title: "Are you sure you want to delete this deck?",
    text: "Its flashcards will be deleted too. This can’t be undone.",
    button: "Delete deck",
    busyLabel: "Deleting deck",
    failed: "We couldn’t delete this deck. Please try again.",
  },
} as const;

type Action = keyof typeof CONFIRMATIONS;

// The More menu from Deck Preview's three-dot button (mockup "More Pop Up 2"):
// a sheet at the bottom with Edit deck, Set info, Reset progress and Delete Set.
// Set info shows the deck's details in the same sheet. Reset and Delete ask
// first, and only the red button goes ahead. The menu and the questions share
// one Modal (iOS can't open a second Modal while the first one is still closing).
export default function DeckOptions({
  deck,
  visible,
  onClose,
  onEdit,
  onReset,
  onDelete,
}: DeckOptionsProps) {
  // null = the menu; otherwise the question being asked.
  const [confirming, setConfirming] = useState<Action | null>(null);
  // Set info is showing in the sheet instead of the menu.
  const [showingInfo, setShowingInfo] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

  // Always reopen on the menu, with no old error.
  const close = () => {
    if (working) return;
    setConfirming(null);
    setShowingInfo(false);
    setError("");
    onClose();
  };

  const edit = () => {
    close();
    onEdit();
  };

  const confirm = async () => {
    if (working || confirming === null) return;
    const action = confirming;
    setWorking(true);
    setError("");
    try {
      await (action === "reset" ? onReset() : onDelete());
      setConfirming(null);
      // Reset stays on Preview, which now shows Not Started; Delete has already
      // left for the Library.
      if (action === "reset") onClose();
    } catch {
      setError(CONFIRMATIONS[action].failed);
    } finally {
      setWorking(false);
    }
  };

  const question = confirming === null ? null : CONFIRMATIONS[confirming];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={close}
    >
      {showingInfo ? (
        // Set info covers the whole screen; its X closes it and the menu.
        <SetInfoPage deck={deck} onClose={close} />
      ) : (
        // The blurred, darkened page behind: tapping it closes the menu (or
        // cancels the question)
        <Pressable
          style={[
            styles.overlay,
            question === null ? styles.overlayMenu : styles.overlayDialog,
          ]}
          onPress={close}
          accessibilityLabel={question === null ? "Close menu" : "Cancel"}
        >
          <PopupBackdrop />
          {/* A plain Pressable here stops taps inside from closing it */}
          {question === null ? (
            <Pressable
              style={styles.sheet}
              role="menu"
              aria-modal
              aria-label="Deck options"
            >
              <View style={styles.handle} />
              {/* The four options, 24 apart */}
              <View style={styles.options}>
                <MenuRow
                  label="Edit deck"
                  icon={<MenuPencilIcon color={TEXT_BLACK} />}
                  onPress={edit}
                />
                <MenuRow
                  label="Set info"
                  icon={<MenuInfoIcon color={TEXT_BLACK} />}
                  onPress={() => setShowingInfo(true)}
                />
                <MenuRow
                  label="Reset progress"
                  icon={<MenuRestartIcon color={TEXT_BLACK} />}
                  onPress={() => setConfirming("reset")}
                />
                <MenuRow
                  label="Delete Set"
                  icon={<MenuTrashIcon color={TEXT_BLACK} />}
                  onPress={() => setConfirming("delete")}
                />
              </View>
            </Pressable>
          ) : (
            <Pressable style={styles.confirmBox} role="alertdialog" aria-modal>
              <Text style={styles.confirmTitle}>{question.title}</Text>
              <Text style={styles.confirmText}>{question.text}</Text>
              {error !== "" && (
                <Text role="alert" style={styles.errorText}>
                  {error}
                </Text>
              )}
              <Pressable
                role="button"
                onPress={confirm}
                disabled={working}
                aria-busy={working}
                style={({ pressed }) => [
                  styles.deleteButton,
                  pressed && styles.pressed,
                ]}
              >
                {working ? (
                  <ActivityIndicator
                    color={WHITE}
                    accessibilityLabel={question.busyLabel}
                  />
                ) : (
                  <Text style={styles.deleteText}>{question.button}</Text>
                )}
              </Pressable>
              <Pressable
                role="button"
                onPress={close}
                disabled={working}
                style={({ pressed }) => [
                  styles.cancelButton,
                  pressed && styles.pressed,
                  working && styles.disabled,
                ]}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
            </Pressable>
          )}
        </Pressable>
      )}
    </Modal>
  );
}

const VISIBILITY_ERROR =
  "We couldn’t change who can see this deck. Please try again.";

// Set info: a full page with when the deck was made and who can see it.
// Choosing Everyone / Just me saves right away (Everyone shows it on Community).
function SetInfoPage({ deck, onClose }: { deck: Deck; onClose: () => void }) {
  const { updateVisibility } = useDecks();
  const insets = useSafeAreaInsets();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // "November 8, 2026"
  const createdOn = new Date(deck.createdAt).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  async function choose(isPublic: boolean) {
    if (saving || isPublic === deck.isPublic) return;
    setSaving(true);
    setError("");
    try {
      await updateVisibility(deck.id, isPublic);
    } catch {
      setError(VISIBILITY_ERROR);
    } finally {
      setSaving(false);
    }
  }

  return (
    <PageBackground variant="linear">
      <ScrollView
        contentContainerStyle={[
          styles.infoPage,
          { paddingTop: Math.max(24, insets.top) },
        ]}
        role="dialog"
        aria-modal
        aria-label="Set info"
      >
        {/* X in the top-right corner */}
        <View style={styles.infoTopBar}>
          <Pressable
            role="button"
            accessibilityLabel="Close"
            onPress={onClose}
            style={({ pressed }) => [
              styles.closeButton,
              pressed && styles.pressed,
            ]}
          >
            <CloseLargeIcon color={TEXT_BLACK} />
          </Pressable>
        </View>

        <View style={styles.infoContent}>
          {/* Created on, in a read-only box */}
          <View style={styles.infoField}>
            <Text style={styles.infoLabel}>Created on</Text>
            <View style={styles.dateBox}>
              <Text style={styles.dateText}>{createdOn}</Text>
            </View>
          </View>

          {/* Visible to: same look as on Create New Deck */}
          <View
            style={styles.visibility}
            role="radiogroup"
            aria-label="Visible to"
          >
            <Text style={styles.infoLabel}>Visible to</Text>
            <View style={styles.visibilityOptions}>
              {([true, false] as const).map((option) => {
                const selected = deck.isPublic === option;
                return (
                  <Pressable
                    key={String(option)}
                    role="radio"
                    aria-checked={selected}
                    disabled={saving}
                    onPress={() => choose(option)}
                    style={styles.visibilityOption}
                  >
                    <RadioIcon color={ORANGE} selected={selected} />
                    <Text style={styles.visibilityText}>
                      {option ? "Everyone" : "Just me"}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {error !== "" && (
              <Text role="alert" style={styles.visibilityError}>
                {error}
              </Text>
            )}
          </View>
        </View>
      </ScrollView>
    </PageBackground>
  );
}

function MenuRow({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: ReactNode;
  onPress: () => void;
}) {
  return (
    <Pressable
      role="menuitem"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      {icon}
      <Text style={styles.rowText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
  },
  // The menu sits at the bottom, full width.
  overlayMenu: {
    justifyContent: "flex-end",
  },
  // The question is centered.
  overlayDialog: {
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  // Cream sheet with rounded top corners and a grab handle (mockup).
  sheet: {
    width: "100%",
    paddingTop: 12,
    paddingBottom: 32,
    paddingHorizontal: 24,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: "#FFF3E9",
  },
  handle: {
    alignSelf: "center",
    width: 134,
    height: 4,
    marginBottom: 12,
    borderRadius: 2,
    backgroundColor: "#6D717F",
  },
  // The four options: column, 24 apart, full width
  options: {
    flexDirection: "column",
    alignItems: "flex-start",
    alignSelf: "stretch",
    gap: 24,
    marginTop: 12,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "stretch",
    gap: 12,
  },
  // ─── Set info page ───
  // padding: 24px 18px (the top also clears the status bar); column; gap 51
  infoPage: {
    flexGrow: 1,
    flexDirection: "column",
    alignItems: "center",
    gap: 51,
    paddingHorizontal: 18,
    paddingBottom: 24,
  },
  infoTopBar: {
    alignSelf: "stretch",
    alignItems: "flex-end",
  },
  // Same 38px grey circle as Deck Preview's Back and More buttons
  closeButton: {
    width: 38,
    height: 38,
    padding: 4,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
    borderRadius: 100,
    backgroundColor: "rgba(158, 162, 174, 0.20)", // Grey-400 at 20%
  },
  // Created on, then Visible to
  infoContent: {
    alignSelf: "stretch",
    gap: 40,
  },
  infoField: {
    gap: 12,
  },
  // "Created on" / "Visible to" (Text Font/B4. Body)
  infoLabel: {
    color: TEXT_BLACK,
    fontFamily: "Inter_700Bold",
    fontSize: 14,
    lineHeight: 20,
  },
  // The date box: padding 10, radius 8, 1px grey border
  dateBox: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "stretch",
    gap: 10,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#9EA2AE", // icon-grey
  },
  dateText: {
    color: TEXT_BLACK,
    fontFamily: "Inter_400Regular",
    fontSize: 16,
    lineHeight: 24,
  },
  // Visible to: column, gap 16, full width (Figma's 350)
  visibility: {
    alignSelf: "stretch",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 16,
  },
  // Same as Create New Deck's Everyone / Just me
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
  visibilityError: {
    color: ERROR_RED,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  rowPressed: {
    opacity: 0.6,
  },
  rowText: {
    color: TEXT_BLACK,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  // Same look as "Restart flashcards?" in Settings.
  confirmBox: {
    width: "100%",
    maxWidth: 400,
    gap: 16,
    paddingVertical: 28,
    paddingHorizontal: 24,
    borderRadius: 16,
    backgroundColor: "#F9FAFB", // Grey-50
    boxShadow: "0 8px 32px 0 rgba(19, 25, 39, 0.19)",
  },
  confirmTitle: {
    color: TEXT_BLACK,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 24,
  },
  confirmText: {
    marginTop: -8,
    marginBottom: 8,
    color: "#6D717F",
    textAlign: "center",
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  errorText: {
    color: ERROR_RED,
    textAlign: "center",
    fontSize: 12,
  },
  deleteButton: {
    height: 48,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    backgroundColor: "#D92D20", // same red as the other delete buttons
  },
  deleteText: {
    color: WHITE,
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 20,
  },
  // 48 tall in the design (minHeight, so larger text sizes grow it instead of
  // cutting the text off); padding 12px 16px; full width
  cancelButton: {
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 16,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "stretch",
    borderRadius: 12,
  },
  cancelText: {
    color: ORANGE,
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 20,
  },
  pressed: {
    opacity: 0.8,
  },
  disabled: {
    opacity: 0.4,
  },
});
