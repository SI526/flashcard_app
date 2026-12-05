import PopupBackdrop from "@/components/PopupBackdrop";
import { BackIcon, ChevronRightIcon, PencilIcon } from "@/components/Icons";
import PageBackground from "@/components/PageBackground";
import { ERROR_RED, ORANGE, ORANGE_100, TEXT_BLACK, TEXT_GREY, WHITE } from "@/constants/theme";
import { USERNAME_PATTERN, USERNAME_RULES_MESSAGE, useAuth } from "@/store/auth";
import { router } from "expo-router";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

// Profile & Settings: edit username, name and email, profile photo, and preferences.
// The username and name can be edited and saved; the email is shown but can't be changed.
// The photo and the preference rows aren't wired up yet.
export default function EditProfile() {
  const { logOut, name, email, updateName, username, updateUsername } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  // Start with the saved name, so the user edits what's already there.
  // (The email can't be changed, so it's only shown.)
  const [nameInput, setNameInput] = useState(name);
  // Whether the user is typing in the name box, so it can show the focused (orange) look.
  const [isEditingName, setIsEditingName] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  // Lets the pencil button put the cursor in the name box.
  const nameInputRef = useRef<TextInput>(null);

  // Username: same idea as the name. The saved one loads a moment after the
  // page opens, so the box picks it up when it arrives.
  // null until they type, so the box shows the saved username once it arrives.
  const [usernameDraft, setUsernameInput] = useState<string | null>(null);
  const usernameInput = usernameDraft ?? username;
  const [isEditingUsername, setIsEditingUsername] = useState(false);
  const [usernameError, setUsernameError] = useState("");
  const usernameInputRef = useRef<TextInput>(null);
  const trimmedUsername = usernameInput.trim();
  const usernameChanged = trimmedUsername !== username;
  const usernameValid = USERNAME_PATTERN.test(trimmedUsername);

  // The big name under the photo: the username, or the full name until one is picked.
  const displayName = username || name;
  const initial = displayName.charAt(0).toUpperCase();
  const trimmedName = nameInput.trim();
  const nameChanged = trimmedName !== name;
  // The name or username differs from what's saved.
  const hasChanges = nameChanged || usernameChanged;
  // Save changes appears once the user taps into either box, and stays while
  // there are unsaved edits (so it doesn't vanish when the keyboard closes).
  const showSaveButton = isEditingName || isEditingUsername || hasChanges || isSaving;
  // Only saves a real name and a valid username (and not twice at once).
  const canSave =
    hasChanges && trimmedName !== "" && (!usernameChanged || usernameValid) && !isSaving;

  // Saves whichever of the name and username changed. On failure the edit stays
  // so they can try again. Returns whether it saved, so the "Save changes?"
  // popup knows if it can leave.
  async function handleSave() {
    if (!canSave) return false;
    setIsSaving(true);
    setSaveError("");
    setUsernameError("");
    if (nameChanged) {
      const message = await updateName(trimmedName);
      if (message !== null) {
        setSaveError(message);
        setIsSaving(false);
        return false;
      }
      setNameInput(trimmedName); // drop any extra spaces they typed
    }
    if (usernameChanged) {
      const message = await updateUsername(trimmedUsername);
      if (message !== null) {
        setUsernameError(message); // e.g. someone already has it
        setIsSaving(false);
        return false;
      }
      setUsernameInput(trimmedUsername);
    }
    setIsSaving(false);
    // Done editing: close the keyboard
    nameInputRef.current?.blur();
    usernameInputRef.current?.blur();
    return true;
  }

  // Back arrow: with unsaved name changes, ask first; otherwise go straight back.
  const [confirmingLeave, setConfirmingLeave] = useState(false);
  function handleBack() {
    if (hasChanges) {
      setConfirmingLeave(true);
      return;
    }
    router.navigate("/profile");
  }

  // "Save changes" in the popup: save, then go back. If saving fails, the popup
  // closes so the error under the name box is visible.
  async function saveAndLeave() {
    const saved = await handleSave();
    setConfirmingLeave(false);
    if (saved) router.navigate("/profile");
  }

  // The pencil on the initial circle opens the profile photo options.
  const [choosingPhoto, setChoosingPhoto] = useState(false);
  const closePhotoOptions = () => setChoosingPhoto(false);

  // Same as the Profile page: the button shows a spinner while this runs, and once
  // logged out, Stack.Protected sends the user to Welcome.
  async function handleLogOut() {
    setIsLoggingOut(true);
    await logOut();
    setIsLoggingOut(false);
  }

  return (
    <PageBackground>
      <ScrollView contentContainerStyle={styles.container}>
        {/* Back to the profile page */}
        <View style={styles.backRow}>
          <Pressable
            role="button"
            accessibilityLabel="Back to profile"
            onPress={handleBack}
            style={({ pressed }) => [styles.backButton, pressed && styles.backButtonPressed]}
          >
            <BackIcon color={TEXT_BLACK} />
          </Pressable>
        </View>

        {/* Page title and description */}
        <View style={styles.header}>
          <Text style={styles.pageTitle}>Profile & Settings</Text>
          <Text style={styles.pageDescription}>
            Update your identity and manage study reminders.
          </Text>
        </View>

        {/* Initial circle (with a pencil to change the photo), username and email */}
        <View style={styles.profileCredentials}>
          <View style={styles.initialCircle}>
            <Text style={styles.initialText}>{initial}</Text>
            <Pressable
              accessibilityLabel="Change profile photo"
              onPress={() => setChoosingPhoto(true)}
              style={styles.photoEditBadge}
            >
              <PencilIcon color={WHITE} size={16} />
            </Pressable>
          </View>
          {/* Username and email, close together */}
          <View style={styles.nameGroup}>
            <Text style={styles.name}>{displayName}</Text>
            <Text style={styles.email}>{email}</Text>
          </View>
        </View>

        {/* Everything the user can change */}
        <View style={styles.settingsPanel}>
          {/* Username: the name other users see on Community and the Leaderboard */}
          <View style={styles.field}>
            <Text style={styles.label}>Username</Text>
            <View style={[styles.inputRow, isEditingUsername && styles.inputRowFocused]}>
              <TextInput
                value={usernameInput}
                onChangeText={(text) => {
                  setUsernameInput(text);
                  setUsernameError(""); // clear an old error once they edit again
                }}
                onFocus={() => setIsEditingUsername(true)}
                onBlur={() => setIsEditingUsername(false)}
                editable={!isSaving}
                placeholder="Pick a username"
                placeholderTextColor={TEXT_GREY}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="username"
                style={styles.input}
                ref={usernameInputRef}
              />
              {/* Pencil: tapping it starts editing the username */}
              <Pressable
                accessibilityLabel="Edit username"
                onPress={() => usernameInputRef.current?.focus()}
              >
                <PencilIcon color={isEditingUsername ? ORANGE : TEXT_GREY} />
              </Pressable>
            </View>
            {usernameChanged && !usernameValid ? (
              <Text style={styles.errorText}>{USERNAME_RULES_MESSAGE}</Text>
            ) : usernameError !== "" ? (
              <Text style={styles.errorText}>{usernameError}</Text>
            ) : (
              <Text style={styles.fieldHint}>This username is visible to other users.</Text>
            )}
          </View>

          {/* Name */}
          <View style={styles.field}>
            <Text style={styles.label}>Name</Text>
            <View style={[styles.inputRow, isEditingName && styles.inputRowFocused]}>
              <TextInput
                value={nameInput}
                onChangeText={(text) => {
                  setNameInput(text);
                  setSaveError(""); // clear an old error once they edit again
                }}
                onFocus={() => setIsEditingName(true)}
                onBlur={() => setIsEditingName(false)}
                editable={!isSaving}
                autoCapitalize="words"
                autoComplete="name"
                style={styles.input}
                ref={nameInputRef}
              />
              {/* Pencil: tapping it starts editing the name */}
              <Pressable accessibilityLabel="Edit name" onPress={() => nameInputRef.current?.focus()}>
                {/* Orange while typing in this box, grey otherwise */}
                <PencilIcon color={isEditingName ? ORANGE : TEXT_GREY} />
              </Pressable>
            </View>
            {trimmedName === "" && <Text style={styles.errorText}>Please enter your name.</Text>}
            {saveError !== "" && <Text style={styles.errorText}>{saveError}</Text>}
          </View>

          {/* Email: shown only, it can't be changed (so no pencil) */}
          <View style={styles.field}>
            <Text style={styles.label}>Email</Text>
            <View style={styles.inputRow}>
              <Text style={[styles.input, styles.readOnlyText]} numberOfLines={1}>
                {email}
              </Text>
            </View>
          </View>

          {/* Preferences */}
          <View style={styles.field}>
            <Text style={styles.label}>Preferences</Text>
            <View style={styles.preferenceList}>
              {/* TODO: let users leave (or rejoin) the leaderboard */}
              <Pressable style={styles.preferenceRow}>
                <View style={styles.rowInfo}>
                  <Text style={styles.rowTitle}>Leaderboard Visibility</Text>
                  <Text style={styles.rowDescription}>You’re participating in the leaderboard</Text>
                </View>
                <ChevronRightIcon color={TEXT_GREY} />
              </Pressable>

              {/* TODO: open study reminder settings */}
              <Pressable style={styles.preferenceRow}>
                <View style={styles.rowInfo}>
                  <Text style={styles.rowTitle}>Study reminders</Text>
                  <Text style={styles.rowDescription}>Daily at 7:00 PM</Text>
                </View>
                <Text style={styles.reminderStatus}>On</Text>
                <ChevronRightIcon color={TEXT_GREY} />
              </Pressable>

              {/* TODO: open notification preferences */}
              <Pressable style={styles.preferenceRow}>
                <View style={styles.rowInfo}>
                  <Text style={styles.rowTitle}>Notification preferences</Text>
                  <Text style={styles.rowDescription}>Push, email, and weekly summary</Text>
                </View>
                <ChevronRightIcon color={TEXT_GREY} />
              </Pressable>

              {/* TODO: open change password */}
              <Pressable style={styles.preferenceRow}>
                <View style={styles.rowInfo}>
                  <Text style={styles.rowTitle}>Change password</Text>
                  <Text style={styles.rowDescription}>Last updated 3 months ago</Text>
                </View>
                <ChevronRightIcon color={TEXT_GREY} />
              </Pressable>
            </View>
          </View>
        </View>

        {/* Log out, below the settings panel */}
        {/* Same as the Log out button on the Profile page */}
        <View style={styles.logOutGroup}>
          {/* Save changes (while editing) above Log out */}
          <View style={styles.buttonGroup}>
            {showSaveButton && (
              <Pressable
                style={[styles.saveButton, !canSave && !isSaving && styles.saveButtonDisabled]}
                onPress={handleSave}
                disabled={!canSave}
              >
                {isSaving && <ActivityIndicator color={WHITE} />}
                <Text style={styles.saveText}>{isSaving ? "Saving…" : "Save changes"}</Text>
              </Pressable>
            )}
            <Pressable
              style={[styles.logOutButton, isLoggingOut && styles.logOutButtonLoading]}
              onPress={handleLogOut}
              disabled={isLoggingOut}
            >
              {isLoggingOut && <ActivityIndicator color={WHITE} />}
              <Text style={[styles.logOutText, isLoggingOut && styles.logOutTextLoading]}>
                {isLoggingOut ? "Logging out…" : "Log out"}
              </Text>
            </Pressable>
          </View>
          <Text style={styles.logOutNote}>You&apos;ll need to log in again to access your decks.</Text>
        </View>
      </ScrollView>

      {/* Shown when the back arrow is pressed with an unsaved name */}
      <Modal
        visible={confirmingLeave}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmingLeave(false)}
      >
        <View style={styles.leaveOverlay}>
          <PopupBackdrop />
          <View style={styles.leaveBox} role="alertdialog" aria-modal>
            <View style={styles.leaveTextGroup}>
              <Text style={styles.leaveTitle}>Save changes?</Text>
              <Text style={styles.leaveDescription}>
                You have unsaved changes to your profile. Would you like to save them?
              </Text>
            </View>
            <View style={styles.leaveButtons}>
              <Pressable
                style={styles.leaveSaveButton}
                onPress={saveAndLeave}
                disabled={isSaving}
              >
                {isSaving && <ActivityIndicator color={WHITE} />}
                <Text style={styles.leaveSaveText}>{isSaving ? "Saving…" : "Save changes"}</Text>
              </Pressable>
              <Pressable
                style={styles.keepEditingButton}
                onPress={() => setConfirmingLeave(false)}
                disabled={isSaving}
              >
                <Text style={styles.keepEditingText}>Keep editing</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Profile photo options, opened by the pencil on the initial circle */}
      <Modal
        visible={choosingPhoto}
        transparent
        animationType="fade"
        onRequestClose={closePhotoOptions}
      >
        <View style={styles.leaveOverlay}>
          {/* Tapping the blurred page behind the popup closes it */}
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={closePhotoOptions}
            accessibilityLabel="Close profile photo options"
          >
            <PopupBackdrop />
          </Pressable>
          <View style={styles.leaveBox} role="dialog" aria-modal aria-label="Profile photo">
            <View style={styles.leaveButtons}>
              {/* TODO: remove the profile photo */}
              <Pressable
                role="button"
                onPress={closePhotoOptions}
                style={({ pressed }) => [styles.keepEditingButton, pressed && styles.backButtonPressed]}
              >
                <Text style={styles.keepEditingText}>Delete Picture</Text>
              </Pressable>
              {/* TODO: take a photo with the camera */}
              <Pressable
                role="button"
                onPress={closePhotoOptions}
                style={({ pressed }) => [styles.keepEditingButton, pressed && styles.backButtonPressed]}
              >
                <Text style={styles.keepEditingText}>Take Picture</Text>
              </Pressable>
              {/* TODO: pick a photo from the library */}
              <Pressable
                role="button"
                onPress={closePhotoOptions}
                style={({ pressed }) => [styles.keepEditingButton, pressed && styles.backButtonPressed]}
              >
                <Text style={styles.keepEditingText}>Choose Existing</Text>
              </Pressable>
            </View>
            <Pressable
              role="button"
              onPress={closePhotoOptions}
              style={({ pressed }) => [styles.photoCancelButton, pressed && styles.backButtonPressed]}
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
  container: {
    // Layout (width 393 / height 1366 come from the screen and the content)
    flexGrow: 1,
    flexDirection: "column",
    alignItems: "center",
    gap: 24, // between every section on the page
    paddingTop: 60,
    paddingHorizontal: 24,
    paddingBottom: 84,
  },
  // Row holding the back arrow
  backRow: {
    alignSelf: "stretch", // width: 345px → full width inside the page padding
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  // Same 38px grey circle as Deck Preview's Back and Edit deck's X
  backButton: {
    width: 38,
    height: 38,
    padding: 4,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
    borderRadius: 100,
    backgroundColor: "rgba(158, 162, 174, 0.20)", // Grey-400 at 20%
  },
  backButtonPressed: {
    opacity: 0.8,
  },
  header: {
    alignSelf: "stretch", // full width, since the page centers its children
  },
  // "Profile & Settings"
  pageTitle: {
    alignSelf: "stretch",
    color: TEXT_BLACK,
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 24,
  },
  // "Update your identity and manage study reminders."
  pageDescription: {
    alignSelf: "stretch",
    color: "#6D717F",
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  // Initial circle, name and email (moved from the Profile page)
  profileCredentials: {
    alignSelf: "stretch", // width: 345px → full width inside the page padding
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 16,
  },
  initialCircle: {
    alignSelf: "center", // the circle stays centered
    width: 80,
    height: 80,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 40, // half the width makes a circle
    backgroundColor: ORANGE,
  },
  // Small orange pencil circle on the bottom-right of the initial circle
  photoEditBadge: {
    position: "absolute",
    right: -4,
    bottom: -4,
    width: 28,
    height: 28,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 2,
    borderColor: WHITE,
    backgroundColor: ORANGE,
  },
  initialText: {
    color: WHITE,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 48,
    lineHeight: 58,
  },
  // Wraps the username and email
  nameGroup: {
    flexDirection: "column",
    alignItems: "center",
    alignSelf: "stretch",
    gap: 8,
  },
  name: {
    alignSelf: "stretch", // full width, so textAlign centers it
    color: TEXT_BLACK,
    fontFamily: "Inter_600SemiBold",
    fontSize: 24,
    lineHeight: 28,
    textAlign: "center",
  },
  email: {
    alignSelf: "stretch", // full width, so textAlign centers it
    color: TEXT_BLACK,
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  // Wraps Name, Email, Profile photo, and Preferences
  settingsPanel: {
    flexDirection: "column",
    alignItems: "flex-start",
    alignSelf: "stretch", // full width, since the page centers its children
    gap: 16,
    padding: 16,
  },
  field: {
    alignSelf: "stretch", // full width, since the panel lines its children up on the left
    gap: 8,
  },
  // "Name", "Email", "Profile photo", "Preferences"
  label: {
    alignSelf: "stretch", // flex: 1 0 0 → full width (flex: 1 here would stretch it taller)
    color: TEXT_BLACK,
    fontFamily: "Inter_500Medium",
    fontSize: 16,
    lineHeight: 24,
  },
  // The input box: the border sits on this row so the pencil is inside the box.
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "stretch",
    gap: 12, // between the text and the pencil
    padding: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ORANGE_100,
    backgroundColor: WHITE,
  },
  // While typing: orange border, white fill (radius 12 and 1.5 border come from inputRow)
  inputRowFocused: {
    borderColor: ORANGE,
    backgroundColor: WHITE,
  },
  // The typed name or email
  input: {
    flex: 1, // flex: 1 0 0 → takes the space left of the pencil
    height: 24, // the spec's 24px line height; lineHeight on a TextInput pushes the text down on iOS
    padding: 0, // the row's 12px padding is the only space around the text
    color: TEXT_BLACK,
    fontFamily: "Inter_400Regular",
    fontSize: 16,
  },
  // Save changes and Log out, stacked
  buttonGroup: {
    flexDirection: "column",
    alignItems: "flex-start",
    alignSelf: "stretch",
    gap: 12,
  },
  saveButton: {
    flexDirection: "row", // spinner and text side by side
    gap: 8,
    height: 48, // the text is centered in this height, so no top/bottom padding
    paddingHorizontal: 20, // (padding 14px top/bottom would cut off the text, like Log out)
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "stretch",
    borderRadius: 12,
    backgroundColor: ORANGE,
  },
  // Faded until there's a changed, non-empty name to save
  saveButtonDisabled: {
    opacity: 0.5,
  },
  // The email box text: the same as the name, but it can't be edited
  readOnlyText: {
    lineHeight: 24, // a Text (unlike a TextInput) centers fine with a line height
  },
  errorText: {
    color: ERROR_RED,
    fontSize: 12,
  },
  // "This username is visible to other users."
  fieldHint: {
    color: "#6D717F",
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  saveText: {
    color: WHITE,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 20,
  },
  // Profile photo box: circle, text, camera
  photoRow: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "stretch",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: "#E5E7EA",
    backgroundColor: WHITE,
  },
  photoCircle: {
    width: 80,
    height: 80,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 40, // half the width makes a circle
    backgroundColor: ORANGE,
  },
  // "Current photo"
  photoTitle: {
    alignSelf: "stretch",
    color: TEXT_BLACK,
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    lineHeight: 20,
  },
  // "Tap to update your profile image."
  photoDescription: {
    alignSelf: "stretch",
    color: "#6D717F",
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  rowInfo: {
    flex: 1,
  },
  // Preference row title, e.g. "Study reminders"
  rowTitle: {
    alignSelf: "stretch",
    color: TEXT_BLACK,
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    lineHeight: 20,
  },
  // Preference row description, e.g. "Daily at 7:00 PM"
  rowDescription: {
    alignSelf: "stretch",
    color: "#6D717F",
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  preferenceList: {
    gap: 12,
  },
  // One preference: text on the left, (On) and arrow on the right
  preferenceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    alignSelf: "stretch",
    gap: 12, // keeps the text from touching "On" or the arrow
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: ORANGE_100,
    backgroundColor: WHITE,
  },
  // "On" next to Study reminders
  reminderStatus: {
    color: ORANGE,
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    lineHeight: 20,
  },
  // Dark see-through layer behind the "Save changes?" popup (same as Edit Deck's)
  leaveOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  // The "Save changes?" popup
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
  // Title and description
  leaveTextGroup: {
    alignSelf: "stretch",
    gap: 8,
  },
  // "Save changes?"
  leaveTitle: {
    alignSelf: "stretch", // full width so text-align: center centers it in the popup
    color: TEXT_BLACK,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 24,
  },
  // "You have unsaved changes to your name…"
  leaveDescription: {
    alignSelf: "stretch",
    color: "#6D717F",
    textAlign: "center",
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  // Save changes and Keep editing, stacked
  leaveButtons: {
    alignSelf: "stretch",
    gap: 12,
  },
  leaveSaveButton: {
    flexDirection: "row", // spinner and text side by side
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 20,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "stretch",
    borderRadius: 12,
    backgroundColor: ORANGE,
  },
  leaveSaveText: {
    // Typography (same as the page's Save changes)
    color: WHITE,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 20,
  },
  keepEditingButton: {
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
  // Cancel in the profile photo popup: like the buttons above it, but no border
  photoCancelButton: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "stretch",
    borderRadius: 12,
    backgroundColor: WHITE,
  },
  keepEditingText: {
    // Typography (same as Log out)
    color: ORANGE,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 20,
  },
  // Log out button and the note under it (same as the Profile page)
  logOutGroup: {
    alignSelf: "stretch",
    gap: 16,
  },
  logOutButton: {
    flexDirection: "row", // spinner and text side by side
    gap: 8,
    height: 48, // the text is centered in this height, so no top/bottom padding
    paddingHorizontal: 20, // (padding 14px top/bottom would leave too little room and cut off the "g")
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "stretch",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ORANGE,
    backgroundColor: WHITE,
    boxShadow: "0 8px 18px 0 rgba(204, 77, 0, 0.16)",
  },
  logOutButtonLoading: {
    borderColor: "#652A06",
    backgroundColor: "#652A06",
  },
  logOutText: {
    color: ORANGE,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 20,
  },
  logOutTextLoading: {
    color: WHITE,
  },
  logOutNote: {
    color: "#6B6B6B",
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    lineHeight: 16,
    textAlign: "center",
  },
});
