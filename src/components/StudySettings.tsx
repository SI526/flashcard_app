import PopupBackdrop from "@/components/PopupBackdrop";
import BreakRemindersDialog from "@/components/BreakRemindersDialog";
import { BORDER_GREY, ERROR_RED, ORANGE, TEXT_BLACK, WHITE } from "@/constants/theme";
import { useAuth } from "@/store/auth";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

type StudySettingsProps = {
  visible: boolean;
  onClose: () => void;
  // Card Orientation: true = term first, false = definition first.
  termFirst: boolean;
  onChangeOrientation: (termFirst: boolean) => void;
  // Shown under the toggle when saving the orientation failed ("" for none).
  orientationError: string;
  onRestart: () => void;
};

// The Settings popup from the gear button (study and Complete screens): Card
// Orientation, Break Reminders and Restart Flashcards. The X (or tapping outside
// the box) closes it, leaving the session exactly where it was.
// Settings, the break reminders popup and the restart question share one Modal
// (iOS can't open a second Modal while the first one is still closing), so this
// just swaps what's inside.
export default function StudySettings({
  visible,
  onClose,
  termFirst,
  onChangeOrientation,
  orientationError,
  onRestart,
}: StudySettingsProps) {
  const { breakReminders } = useAuth();
  const remindersOn = breakReminders !== null;
  const [page, setPage] = useState<"menu" | "breakReminders" | "restart">("menu");

  // Always reopen on Settings.
  const close = () => {
    setPage("menu");
    onClose();
  };

  const restart = () => {
    onRestart();
    close();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      {/* The dark area around the box: tapping it closes the popup */}
      <Pressable style={styles.overlay} onPress={close} accessibilityLabel="Close settings">
        <PopupBackdrop />
        {/* A plain Pressable here stops taps inside the box from closing it */}
        {page === "menu" ? (
          <Pressable style={styles.box} role="dialog" aria-modal aria-label="Settings">
            <View style={styles.header}>
              <Text role="heading" style={styles.title}>
                Settings
              </Text>
              <Pressable
                role="button"
                accessibilityLabel="Close settings"
                onPress={close}
                hitSlop={8}
                style={({ pressed }) => pressed && styles.pressed}
              >
                <SymbolView
                  name={{ ios: "xmark", android: "close", web: "close" }}
                  size={22}
                  tintColor={TEXT_BLACK}
                />
              </Pressable>
            </View>

            {/* Card Orientation: which side appears first */}
            <View style={styles.section}>
              <View style={styles.sectionText}>
                <Text style={styles.label}>Card Orientation</Text>
                <Text style={styles.help}>Choose which side appears first.</Text>
              </View>
              <View style={styles.segmented} role="radiogroup" aria-label="Card Orientation">
                <Segment label="Term" selected={termFirst} onPress={() => onChangeOrientation(true)} />
                <Segment
                  label="Definition"
                  selected={!termFirst}
                  onPress={() => onChangeOrientation(false)}
                />
              </View>
              {orientationError !== "" && (
                <Text role="alert" style={styles.errorText}>
                  {orientationError}
                </Text>
              )}
            </View>

            {/* Break Reminders: On when saved on the account, Off otherwise */}
            <View style={styles.section}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Break Reminders</Text>
                <Text style={styles.status}>{remindersOn ? "On" : "Off"}</Text>
              </View>
              <Pressable
                role="button"
                onPress={() => setPage("breakReminders")}
                style={({ pressed }) => [styles.remindersButton, pressed && styles.pressed]}
              >
                <Text style={styles.remindersButtonText}>
                  {remindersOn ? "Update Reminders" : "Add Reminders"}
                </Text>
              </Pressable>
            </View>

            <View style={styles.divider} />

            <Pressable
              role="button"
              onPress={() => setPage("restart")}
              style={({ pressed }) => [styles.restartLink, pressed && styles.pressed]}
            >
              <Text style={styles.restartLinkText}>Restart Flashcards</Text>
            </Pressable>
          </Pressable>
        ) : page === "breakReminders" ? (
          <Pressable style={styles.dialog} role="dialog" aria-modal>
            {/* Saving, deleting or cancelling comes back to Settings, which then
                shows the new On/Off status */}
            <BreakRemindersDialog onClose={() => setPage("menu")} />
          </Pressable>
        ) : (
          <Pressable style={styles.confirmBox} role="alertdialog" aria-modal>
            <View style={styles.confirmTextGroup}>
              <Text style={styles.confirmTitle}>Restart flashcards?</Text>
              <Text style={styles.confirmText}>
                Reset progress for this study session? Your deck and reminders won’t change.
              </Text>
            </View>
            <Pressable
              role="button"
              onPress={restart}
              style={({ pressed }) => [styles.confirmDanger, pressed && styles.pressed]}
            >
              <Text style={styles.confirmDangerText}>Restart Flashcards</Text>
            </Pressable>
            {/* Keep Studying goes straight back to where they were */}
            <Pressable
              role="button"
              onPress={close}
              style={({ pressed }) => [styles.confirmKeep, pressed && styles.pressed]}
            >
              <Text style={styles.confirmKeepText}>Keep Studying</Text>
            </Pressable>
          </Pressable>
        )}
      </Pressable>
    </Modal>
  );
}

// One half of the Card Orientation toggle. The selected half is filled orange.
function Segment({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      role="radio"
      aria-checked={selected}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.segment, selected && styles.segmentSelected]}
    >
      <Text style={[styles.segmentText, selected && styles.segmentTextSelected]}>{label}</Text>
    </Pressable>
  );
}

// Sprint 4 mockup (assets/sprint4_screenshots)
const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  box: {
    width: "100%",
    maxWidth: 400,
    gap: 24,
    paddingTop: 24,
    paddingBottom: 20,
    paddingHorizontal: 24,
    borderRadius: 16,
    backgroundColor: "#F9FAFB", // Grey-50
    boxShadow: "0 8px 32px 0 rgba(19, 25, 39, 0.19)",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: {
    color: TEXT_BLACK,
    fontFamily: "Inter_600SemiBold",
    fontSize: 20,
    lineHeight: 28,
  },
  section: {
    gap: 12,
  },
  sectionText: {
    gap: 8,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  label: {
    color: TEXT_BLACK,
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 20,
  },
  help: {
    color: "#6D717F",
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  // "On" / "Off" next to Break Reminders
  status: {
    color: ORANGE,
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 20,
  },
  // Card Orientation toggle: a grey track with the selected half filled orange
  segmented: {
    flexDirection: "row",
    padding: 4,
    gap: 4,
    borderRadius: 8,
    backgroundColor: "#E5E7EA", // Grey-200
  },
  segment: {
    flex: 1,
    height: 32,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 6,
  },
  segmentSelected: {
    backgroundColor: ORANGE,
  },
  segmentText: {
    color: ORANGE,
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    lineHeight: 16,
  },
  segmentTextSelected: {
    color: WHITE,
  },
  errorText: {
    color: ERROR_RED,
    textAlign: "center",
    fontSize: 12,
  },
  // Add Reminders / Update Reminders
  remindersButton: {
    height: 40,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    backgroundColor: ORANGE,
  },
  remindersButtonText: {
    color: WHITE,
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 20,
  },
  divider: {
    height: 1,
    backgroundColor: BORDER_GREY,
  },
  restartLink: {
    alignSelf: "center",
    paddingVertical: 4,
  },
  restartLinkText: {
    color: ORANGE,
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 20,
  },
  dialog: {
    width: "100%",
    maxWidth: 400,
  },
  // "Restart flashcards?" (same look as "Delete break reminders?")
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
  confirmTextGroup: {
    gap: 8,
    marginBottom: 8,
  },
  confirmTitle: {
    color: TEXT_BLACK,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 24,
  },
  confirmText: {
    color: "#6D717F",
    textAlign: "center",
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  confirmDanger: {
    height: 48,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    backgroundColor: "#D92D20", // same red as Delete reminders
  },
  confirmDangerText: {
    color: WHITE,
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 20,
  },
  confirmKeep: {
    height: 48,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ORANGE,
    backgroundColor: WHITE,
  },
  confirmKeepText: {
    color: ORANGE,
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 20,
  },
  pressed: {
    opacity: 0.7,
  },
});
