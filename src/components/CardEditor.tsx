import { CARD_BORDER, CARD_RADIUS } from "@/components/Flashcard";
import { DeleteCardIcon } from "@/components/Icons";
import { ORANGE, TEXT_BLACK, WHITE } from "@/constants/theme";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

type CardEditorProps = {
  definition: string;
  onChange: (definition: string) => void;
  onDelete: () => void;
  onCancel: () => void;
  onSave: () => void;
  // True while saving: nothing can be changed or pressed.
  disabled?: boolean;
  // False while the definition is empty.
  canSave?: boolean;
  // False for a deck's last card: a deck always keeps at least one card.
  canDelete?: boolean;
};

// Edit mode for a practice card (Sprint 5 mockup "Flashcard buttons greyed out
// when editing"): the card turns into an "Edit definition" box, with delete on
// the bottom left and Cancel / Save on the bottom right. The screen owns the
// pending text and decides what Save and Cancel do.
export default function CardEditor({
  definition,
  onChange,
  onDelete,
  onCancel,
  onSave,
  disabled,
  canSave = true,
  canDelete = true,
}: CardEditorProps) {
  const deleteDisabled = disabled || !canDelete;
  const saveDisabled = disabled || !canSave;
  return (
    <View style={styles.card}>
      <Text style={styles.label}>Edit definition</Text>

      <TextInput
        multiline
        autoFocus
        editable={!disabled}
        accessibilityLabel="Edit definition"
        placeholder="Definition"
        placeholderTextColor="#9EA2AE"
        value={definition}
        onChangeText={onChange}
        style={styles.input}
      />

      <View style={styles.footer}>
        <Pressable
          role="button"
          accessibilityLabel="Delete card"
          accessibilityHint={canDelete ? undefined : "A deck needs at least one card."}
          onPress={onDelete}
          disabled={deleteDisabled}
          style={({ pressed }) => [
            styles.deleteButton,
            pressed && styles.outlinePressed,
            deleteDisabled && styles.disabled,
          ]}
        >
          <DeleteCardIcon color={ORANGE} />
        </Pressable>

        <View style={styles.saveButtons}>
          <Pressable
            role="button"
            onPress={onCancel}
            disabled={disabled}
            style={({ pressed }) => [
              styles.button,
              styles.cancelButton,
              pressed && styles.outlinePressed,
              disabled && styles.disabled,
            ]}
          >
            <Text style={[styles.buttonText, styles.cancelText]}>Cancel</Text>
          </Pressable>
          <Pressable
            role="button"
            onPress={onSave}
            disabled={saveDisabled}
            style={({ pressed }) => [
              styles.button,
              styles.saveButton,
              pressed && styles.filledPressed,
              saveDisabled && styles.disabled,
            ]}
          >
            <Text style={[styles.buttonText, styles.saveText]}>Save</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

// Same size, corners and border as the practice card (see Flashcard.tsx).
const styles = StyleSheet.create({
  card: {
    ...StyleSheet.absoluteFill,
    gap: 12,
    paddingTop: 20,
    paddingBottom: 16,
    paddingHorizontal: 16,
    borderRadius: CARD_RADIUS,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    backgroundColor: WHITE,
    boxShadow: "0 4px 8px 0 rgba(19, 25, 39, 0.12)",
  },
  label: {
    paddingHorizontal: 8,
    color: "#A84500", // a darker orange, as in the mockup
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
    lineHeight: 16,
  },
  input: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#FFD2AD",
    backgroundColor: "#FFFCFA",
    color: TEXT_BLACK,
    fontFamily: "Inter_400Regular",
    fontSize: 16,
    lineHeight: 24,
    textAlign: "left",
    textAlignVertical: "top",
  },
  // Delete on the left, Cancel and Save on the right.
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 8,
  },
  deleteButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ORANGE,
    backgroundColor: WHITE,
  },
  saveButtons: {
    flexDirection: "row",
    gap: 8,
  },
  button: {
    height: 40,
    minWidth: 82,
    paddingHorizontal: 20,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },
  cancelButton: {
    borderWidth: 1.5,
    borderColor: ORANGE,
    backgroundColor: WHITE,
  },
  saveButton: {
    backgroundColor: ORANGE,
  },
  buttonText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 20,
  },
  cancelText: {
    color: ORANGE,
  },
  saveText: {
    color: WHITE,
  },
  outlinePressed: {
    backgroundColor: "#FFF5EB",
  },
  filledPressed: {
    opacity: 0.8,
  },
  disabled: {
    opacity: 0.4,
  },
});
