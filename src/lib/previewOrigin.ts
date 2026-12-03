// Which tab the deck preview was last opened from, so its Back button returns
// there. Library and Create set "library"; Community sets "community" (your own
// public deck). Edit deck, Study and Complete don't change it, so coming back to
// the preview from them still remembers where it was opened from.
export type PreviewOrigin = "library" | "community";

let origin: PreviewOrigin = "library";

export function setPreviewOrigin(from: PreviewOrigin) {
  origin = from;
}

export function getPreviewOrigin() {
  return origin;
}
