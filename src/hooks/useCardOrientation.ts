import { type CardOrientation, useAuth } from "@/store/auth";
import { useRef, useState } from "react";

// Card Orientation (which side of each card appears first), saved on the account.
// While a change is saving, the new choice shows right away; if saving fails, it
// goes back to the saved one and `error` says so.
// `onChange` runs whenever the side shown first changes (e.g. to turn the current card).
export function useCardOrientation(onChange?: () => void) {
  const { cardOrientation, saveCardOrientation } = useAuth();
  const [pending, setPending] = useState<CardOrientation | null>(null);
  const [error, setError] = useState("");
  const latestSave = useRef(0);
  const termFirst = (pending ?? cardOrientation) === "term";

  async function changeOrientation(nextTermFirst: boolean) {
    if (nextTermFirst === termFirst) return;
    const orientation: CardOrientation = nextTermFirst ? "term" : "definition";
    setPending(orientation);
    setError("");
    onChange?.();
    // Only the last of several quick taps decides what shows once saving finishes.
    const saveId = ++latestSave.current;
    const message = await saveCardOrientation(orientation);
    if (saveId !== latestSave.current) return;
    setPending(null);
    if (message !== null) {
      setError(message);
      onChange?.();
    }
  }

  return { termFirst, changeOrientation, error, clearError: () => setError("") };
}
