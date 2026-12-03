import { supabase } from "@/lib/supabase";
import { isAuthApiError, isAuthRetryableFetchError, type Session } from "@supabase/supabase-js";
import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";

// Who is logged in, backed by Supabase Auth.
// The functions return an error message to show the user, or null if it worked.
// `Promise<...>` means the function talks to the internet and finishes later (use `await`).
type AuthStore = {
  isLoggedIn: boolean;
  isLoading: boolean;
  userId: string | null; // the logged-in user's Supabase id, or null when logged out
  name: string; // the full name from sign-up ("" if none, e.g. older accounts)
  email: string; // the logged-in user's email ("" when logged out)
  timeZone: string | null; // the account's saved time zone, e.g. "America/Detroit" (null until first saved)
  breakReminders: BreakReminders | null; // the saved break reminder settings (null = reminders off)
  saveBreakReminders: (settings: BreakReminders | null) => Promise<string | null>;
  cardOrientation: CardOrientation; // which side of each card appears first ("term" until changed)
  saveCardOrientation: (orientation: CardOrientation) => Promise<string | null>;
  logIn: (email: string, password: string) => Promise<string | null>;
  signUp: (
    name: string,
    email: string,
    password: string,
    username: string,
  ) => Promise<string | null>;
  logOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<string | null>;
  updateName: (name: string) => Promise<string | null>;
  username: string; // the public name other users see ("" until one is picked)
  updateUsername: (username: string) => Promise<string | null>;
};

// Usernames: 3–20 letters, numbers or underscores (Supabase checks this too).
export const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;
export const USERNAME_RULES_MESSAGE = "Use 3–20 letters, numbers or underscores.";
export const USERNAME_TAKEN_MESSAGE = "That username is taken. Please try another.";

// Asks Supabase whether a username is free (works before logging in).
// Returns null if it's free, or a message to show if not.
export async function checkUsername(username: string) {
  if (!USERNAME_PATTERN.test(username)) return USERNAME_RULES_MESSAGE;
  try {
    const { data, error } = await supabase.rpc("username_available", { wanted: username });
    if (error) return "We couldn’t check that username. Please try again.";
    return data ? null : USERNAME_TAKEN_MESSAGE;
  } catch {
    return "We couldn’t check that username. Please try again.";
  }
}

// Break reminder settings, in minutes (each 5 to 60).
export type BreakReminders = { intervalMinutes: number; breakMinutes: number };

// Card Orientation from the study screen's Settings: which side appears first.
export type CardOrientation = "term" | "definition";

// Shown when saving the card orientation fails.
const SAVE_ORIENTATION_FAILED_MESSAGE = "We couldn’t save your card orientation. Please try again.";

// Shown when saving break reminders fails.
const SAVE_REMINDERS_FAILED_MESSAGE = "We couldn’t save your reminders. Please try again.";

// Shown when someone signs up with an email that already has an account.
export const DUPLICATE_EMAIL_MESSAGE =
  "An account with this email already exists. Would you like to log in with this email?";

// Shown when sign-up fails because of the connection or a Supabase service problem.
const REGISTRATION_FAILED_MESSAGE =
  "We couldn’t complete registration. Please try again.";

// Shown when the email isn't registered or the password is wrong (Supabase doesn't say which).
const WRONG_CREDENTIALS_MESSAGE =
  "The email or password is incorrect. Please try again.";

// Shown when login fails because of the connection or a Supabase service problem.
const LOGIN_FAILED_MESSAGE = "We couldn’t log you in. Please try again.";

// Shown when saving a new name fails.
const UPDATE_NAME_FAILED_MESSAGE = "We couldn’t save your name. Please try again.";

// Shown when saving a new username fails, or someone already has it.
const UPDATE_USERNAME_FAILED_MESSAGE = "We couldn’t save your username. Please try again.";

const AuthContext = createContext<AuthStore | null>(null);

// A saved login can outlive its account: if the account was deleted in Supabase
// (Authentication → Users), the app would stay "logged in" but every save would
// fail. This asks Supabase about the account once at startup and, if it's gone,
// logs out on this device, which sends the user to the login page.
// Only those two answers log out; being offline or a slow connection never does.
function checkAccountStillExists() {
  supabase.auth.getUser().then(({ error }) => {
    if (
      isAuthApiError(error) &&
      (error.code === "user_not_found" || error.code === "session_not_found")
    ) {
      supabase.auth.signOut({ scope: "local" });
    }
  });
}

export function AuthProvider({ children }: { children: ReactNode }) {
  // Hooks like useState must live inside the component.
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // 1. Load a login saved from last time (AsyncStorage keeps it).
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setIsLoading(false);
      if (data.session) checkAccountStillExists();
    });

    // 2. Update `session` whenever the user logs in or out, so screens never set it themselves.
    const { data } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });

    // 3. Stop listening if this provider is ever removed.
    return () => data.subscription.unsubscribe();
  }, []);

  // Logged in = Supabase has a session.
  const isLoggedIn = session !== null;
  const userId = session?.user.id ?? null;
  // `user_metadata` is where Supabase keeps the extra info we saved at sign-up.
  const name: string = session?.user.user_metadata.name ?? "";
  const email = session?.user.email ?? "";
  // Saved the first time the user studies (see the streaks store).
  const timeZone: string | null = session?.user.user_metadata.time_zone ?? null;
  // Saved from the study screen's Break reminders popup; missing means reminders are off.
  const breakReminders: BreakReminders | null =
    session?.user.user_metadata.break_reminders ?? null;
  // Saved from the study screen's Settings; missing (never changed) means term first.
  const cardOrientation: CardOrientation =
    session?.user.user_metadata.card_orientation === "definition" ? "definition" : "term";

  // The username lives in `profiles` (so other users can see it), not on the
  // login account, so it's loaded separately whenever someone logs in. It's kept
  // with whose it is, so a logged-out (or different) user never sees it.
  const [loadedUsername, setLoadedUsername] = useState<{ userId: string; username: string } | null>(
    null,
  );
  const username = loadedUsername?.userId === userId ? loadedUsername.username : "";
  useEffect(() => {
    if (userId === null) return;
    let cancelled = false;
    supabase
      .from("profiles")
      .select("username")
      .eq("id", userId)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled) setLoadedUsername({ userId, username: data?.username ?? "" });
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  async function logIn(email: string, password: string) {
    let error;
    try {
      ({ error } = await supabase.auth.signInWithPassword({ email, password }));
    } catch {
      // Something unexpected broke before Supabase could answer.
      return LOGIN_FAILED_MESSAGE;
    }

    if (error) {
      if (error.code === "invalid_credentials")
        return WRONG_CREDENTIALS_MESSAGE;
      // No connection, or Supabase itself had a problem (status 500+).
      if (isAuthRetryableFetchError(error) || (error.status ?? 0) >= 500) {
        return LOGIN_FAILED_MESSAGE;
      }
      // Anything else (e.g. email not confirmed yet) tells the user what to do.
      return error.message;
    }
    return null;
  }

  // Email confirmation is off in Supabase, so a successful sign-up logs the user
  // in right away (onAuthStateChange picks up the new session).
  async function signUp(name: string, email: string, password: string, username: string) {
    let data, error;
    try {
      // `options.data` saves the name on the account, so every screen can read it later.
      // The username rides along too; Supabase copies both into `profiles`
      // (see handle_new_user in schema.sql).
      ({ data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { name, username } },
      }));
    } catch {
      // Something unexpected broke before Supabase could answer.
      return REGISTRATION_FAILED_MESSAGE;
    }

    if (error) {
      // With confirmation off, Supabase reports a taken email as an error.
      if (error.code === "user_already_exists") return DUPLICATE_EMAIL_MESSAGE;
      // No connection, or Supabase itself had a problem (status 500+).
      if (isAuthRetryableFetchError(error) || (error.status ?? 0) >= 500) {
        return REGISTRATION_FAILED_MESSAGE;
      }
      // Anything else (e.g. password too short) tells the user what to fix.
      return error.message;
    }
    // With confirmation on, Supabase hides it (so strangers can't check who has an account)
    // and returns a user with no identities. A real new account always has one.
    if (data.user && data.user.identities?.length === 0) {
      return DUPLICATE_EMAIL_MESSAGE;
    }
    return null;
  }

  async function logOut() {
    await supabase.auth.signOut();
  }

  async function resetPassword(email: string) {
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    return error ? error.message : null;
  }

  // Saves break reminder settings on the account (null turns them off), so they
  // follow the user to every device. Like the name, `breakReminders` updates everywhere.
  async function saveBreakReminders(settings: BreakReminders | null) {
    try {
      const { error } = await supabase.auth.updateUser({ data: { break_reminders: settings } });
      return error ? SAVE_REMINDERS_FAILED_MESSAGE : null;
    } catch {
      return SAVE_REMINDERS_FAILED_MESSAGE;
    }
  }

  // Saves which side of each card appears first, so it follows the user to every
  // study session and device. Like break reminders, `cardOrientation` updates everywhere.
  async function saveCardOrientation(orientation: CardOrientation) {
    try {
      const { error } = await supabase.auth.updateUser({ data: { card_orientation: orientation } });
      return error ? SAVE_ORIENTATION_FAILED_MESSAGE : null;
    } catch {
      return SAVE_ORIENTATION_FAILED_MESSAGE;
    }
  }

  // Saves a new name on the account (the same place sign-up put it). Supabase then
  // sends the updated user to onAuthStateChange, so `name` updates on every screen.
  // Also saves it to your row in `profiles` (other users can't read it there).
  // A plain update, not an upsert: an upsert has to be able to read the name
  // column, which the privacy rule in schema.sql blocks. Every account gets a
  // profile row at sign-up; if one is somehow missing, it's added instead.
  async function updateName(name: string) {
    try {
      const { error } = await supabase.auth.updateUser({ data: { name } });
      if (error) return UPDATE_NAME_FAILED_MESSAGE;
      if (userId !== null) {
        const { error: profileError, count } = await supabase
          .from("profiles")
          .update({ name }, { count: "exact" })
          .eq("id", userId);
        if (profileError) return UPDATE_NAME_FAILED_MESSAGE;
        if (count === 0) {
          const { error: insertError } = await supabase
            .from("profiles")
            .insert({ id: userId, name });
          if (insertError) return UPDATE_NAME_FAILED_MESSAGE;
        }
      }
      return null;
    } catch {
      // Something unexpected broke before Supabase could answer (e.g. no connection).
      return UPDATE_NAME_FAILED_MESSAGE;
    }
  }

  // Saves a new username to `profiles`. Returns a message if it's taken or saving fails.
  async function updateUsername(newUsername: string) {
    if (userId === null) return UPDATE_USERNAME_FAILED_MESSAGE;
    try {
      const { error } = await supabase
        .from("profiles")
        .upsert({ id: userId, username: newUsername });
      if (error) {
        if (error.code === "23505") return USERNAME_TAKEN_MESSAGE; // unique: someone has it
        if (error.code === "23514") return USERNAME_RULES_MESSAGE; // check: wrong format
        return UPDATE_USERNAME_FAILED_MESSAGE;
      }
      setLoadedUsername({ userId, username: newUsername });
      return null;
    } catch {
      // Something unexpected broke before Supabase could answer (e.g. no connection).
      return UPDATE_USERNAME_FAILED_MESSAGE;
    }
  }

  return (
    <AuthContext.Provider
      value={{
        isLoggedIn,
        isLoading,
        userId,
        name,
        email,
        timeZone,
        breakReminders,
        saveBreakReminders,
        cardOrientation,
        saveCardOrientation,
        logIn,
        signUp,
        logOut,
        resetPassword,
        updateName,
        username,
        updateUsername,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const store = useContext(AuthContext);
  if (!store) throw new Error("useAuth must be used inside AuthProvider");
  return store;
}
