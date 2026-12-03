import { Redirect } from "expo-router";

// The app's start page ("/"). Library is the first tab now, so this just sends
// the user there. Library shows "Create your first deck" until they have a deck.
export default function Index() {
  return <Redirect href="/library" />;
}
