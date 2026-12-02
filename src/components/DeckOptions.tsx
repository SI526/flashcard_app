import { PencilIcon, ResetIcon, TrashIcon } from "@/components/Icons";
import { ERROR_RED, ORANGE, TEXT_BLACK, WHITE } from "@/constants/theme";
import { BlurView } from "expo-blur";
import { type ReactNode, useState } from "react";
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from "react-native";

type DeckOptionsProps = {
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
    title: "Reset progress for this deck?",
    text: "Your viewed, known and still learning cards will be cleared, and the deck will go back to Not Started. Your cards won’t change.",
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
// a sheet at the bottom with Edit deck, Reset progress and Delete Set. Reset and
// Delete ask first, and only the red button goes ahead. The menu and the
// questions share one Modal (iOS can't open a second Modal while the first one
// is still closing).
export default function DeckOptions({
  visible,
  onClose,
  onEdit,
  onReset,
  onDelete,
}: DeckOptionsProps) {
  // null = the menu; otherwise the question being asked.
  const [confirming, setConfirming] = useState<Action | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

  // Always reopen on the menu, with no old error.
  const close = () => {
    if (working) return;
    setConfirming(null);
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
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      {/* The blurred, darkened page behind: tapping it closes the menu (or
          cancels the question) */}
      <Pressable
        style={[styles.overlay, question === null ? styles.overlayMenu : styles.overlayDialog]}
        onPress={close}
        accessibilityLabel={question === null ? "Close menu" : "Cancel"}
      >
        {/* intensity 10 is Figma's blur(2px), as on Edit Deck */}
        <BlurView intensity={10} tint="dark" style={StyleSheet.absoluteFill} />
        {/* A plain Pressable here stops taps inside from closing it */}
        {question === null ? (
          <Pressable style={styles.sheet} role="menu" aria-modal aria-label="Deck options">
            <View style={styles.handle} />
            <MenuRow label="Edit deck" icon={<PencilIcon color={TEXT_BLACK} />} onPress={edit} />
            <MenuRow
              label="Reset progress"
              icon={<ResetIcon color={TEXT_BLACK} />}
              onPress={() => setConfirming("reset")}
            />
            <MenuRow
              label="Delete Set"
              icon={<TrashIcon color={TEXT_BLACK} size={24} />}
              onPress={() => setConfirming("delete")}
            />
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
              style={({ pressed }) => [styles.deleteButton, pressed && styles.pressed]}
            >
              {working ? (
                <ActivityIndicator color={WHITE} accessibilityLabel={question.busyLabel} />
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
    </Modal>
  );
}

function MenuRow({ label, icon, onPress }: { label: string; icon: ReactNode; onPress: () => void }) {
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
    backgroundColor: "rgba(20, 17, 15, 0.32)",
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
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 15,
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
  cancelButton: {
    height: 48,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ORANGE,
    backgroundColor: WHITE,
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
