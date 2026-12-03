import AddedToast from "@/components/AddedToast";
import AddToDeckPicker from "@/components/AddToDeckPicker";
import PageBackground from "@/components/PageBackground";
import { AddIcon, SearchIcon } from "@/components/Icons";
import Leaderboard, { LeaderboardRanks, YourStanding } from "@/components/Leaderboard";
import { ORANGE, ORANGE_100, TEXT_BLACK, WHITE } from "@/constants/theme";
import {
  COMMUNITY_LOAD_ERROR,
  type CommunityDeck,
  monthYear,
  useCommunityDecks,
} from "@/hooks/useCommunityDecks";
import { useLeaderboard } from "@/hooks/useLeaderboard";
import { setPreviewOrigin } from "@/lib/previewOrigin";
import { useAuth } from "@/store/auth";
import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

// Lighter orange of the "+" button in the mockup.
const ADD_ORANGE = "#F7821B";
const GREY_500 = "#6D717F";

// How far down the Community page was scrolled. Kept outside the screen so it
// survives opening a deck's preview (even if this screen is rebuilt meanwhile),
// and the page can come back to the same spot.
let savedScrollY = 0;

// Community tab: everyone's public decks (Library), plus the weekly Leaderboard.
export default function CommunityScreen() {
  const scrollRef = useRef<ScrollView>(null);
  // Only record scrolling while this page is on screen (hiding it can report 0).
  const isFocused = useRef(false);
  // How tall the page's content is, and whether it still has to scroll back
  // once enough of the list has loaded.
  const contentHeight = useRef(0);
  const restorePending = useRef(false);

  // Coming back to this page: return to where it was scrolled.
  useFocusEffect(
    useCallback(() => {
      isFocused.current = true;
      if (contentHeight.current > savedScrollY) {
        scrollRef.current?.scrollTo({ y: savedScrollY, animated: false });
      } else {
        restorePending.current = true; // the list is still loading; see onContentSizeChange
      }
      return () => {
        isFocused.current = false;
      };
    }, []),
  );

  const [view, setView] = useState<"library" | "leaderboard">("library");
  // Leaderboard: your minutes first, then the ranked list from "See Leaderboard".
  const [showRanks, setShowRanks] = useState(false);
  // Loaded here so the ranked list and the floating "Your standing" bar share it.
  const leaderboard = useLeaderboard();
  const showingRanks = view === "leaderboard" && showRanks;
  // "Added to Library" / "Added to Biology" after adding a set (null = hidden).
  const [toast, setToast] = useState<string | null>(null);
  const hideToast = useCallback(() => setToast(null), []);

  return (
    <PageBackground>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.container, showingRanks && styles.roomForStanding]}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        onScroll={(event) => {
          if (isFocused.current) savedScrollY = event.nativeEvent.contentOffset.y;
        }}
        onContentSizeChange={(_, height) => {
          contentHeight.current = height;
          // The decks just loaded after coming back: now there's room to scroll back.
          if (restorePending.current && height > savedScrollY) {
            restorePending.current = false;
            scrollRef.current?.scrollTo({ y: savedScrollY, animated: false });
          }
        }}
      >
        {/* Library / Leaderboard switch */}
        <View style={styles.switcher} role="tablist">
          {(["library", "leaderboard"] as const).map((option) => {
            const selected = view === option;
            return (
              <Pressable
                key={option}
                role="tab"
                aria-selected={selected}
                onPress={() => setView(option)}
                style={[styles.switchOption, selected && styles.switchOptionSelected]}
              >
                <Text style={[styles.switchText, selected && styles.switchTextSelected]}>
                  {option === "library" ? "Library" : "Leaderboard"}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {view === "library" ? (
          <CommunityLibrary onAdded={setToast} />
        ) : showRanks ? (
          <LeaderboardRanks data={leaderboard} onBack={() => setShowRanks(false)} />
        ) : (
          <Leaderboard data={leaderboard} onSeeRanks={() => setShowRanks(true)} />
        )}
      </ScrollView>
      {/* Floats over the bottom of the ranked list */}
      {showingRanks && <YourStanding data={leaderboard} />}
      {/* Stays at the bottom of the screen while the page scrolls */}
      <AddedToast message={toast} onHide={hideToast} />
    </PageBackground>
  );
}

// `onAdded` shows the "Added to…" toast (it's drawn by CommunityScreen, outside
// the scrolling page).
function CommunityLibrary({ onAdded }: { onAdded: (message: string) => void }) {
  const { userId } = useAuth();
  const { decks, isLoading, failed, retry } = useCommunityDecks();
  const [search, setSearch] = useState("");
  // The set whose "+" was tapped: the "Add to…" popup is open for it.
  const [addingSetId, setAddingSetId] = useState<string | null>(null);

  // Matches the deck name or description, ignoring upper/lower case.
  const query = search.trim().toLowerCase();
  const shown = query
    ? decks.filter(
        (deck) =>
          deck.title.toLowerCase().includes(query) ||
          deck.description.toLowerCase().includes(query),
      )
    : decks;

  // Your own deck opens its normal preview; anyone else's opens read-only.
  function open(deck: CommunityDeck) {
    if (deck.ownerId === userId) {
      setPreviewOrigin("community"); // its Back button returns here
      router.push({ pathname: "/preview", params: { id: deck.id } });
    } else {
      router.push({ pathname: "/communityDeck", params: { id: deck.id } });
    }
  }

  return (
    <View style={styles.library}>
      <Text role="heading" style={styles.title}>
        Community Library
      </Text>

      {/* The border turns gray once something is typed */}
      <View style={[styles.searchBox, search !== "" && styles.searchBoxFilled]}>
        <SearchIcon color={GREY_500} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search community library"
          placeholderTextColor={GREY_500}
          accessibilityLabel="Search community library"
          autoCorrect={false}
          returnKeyType="search"
          style={styles.searchInput}
        />
      </View>

      {/* While searching or when there's nothing to show, how many decks match;
          otherwise "Recently Added" */}
      <Text style={styles.sectionLabel}>
        {query || (!isLoading && !failed && shown.length === 0)
          ? `${shown.length} Result(s)`
          : "Recently Added"}
      </Text>

      {/* "Add to…": a new deck or one of the user's decks */}
      <AddToDeckPicker
        setId={addingSetId}
        onClose={() => setAddingSetId(null)}
        onAdded={(message) => {
          setAddingSetId(null);
          onAdded(message);
        }}
      />

      {isLoading ? (
        <ActivityIndicator color={ORANGE} style={styles.spinner} />
      ) : failed ? (
        // Couldn't load (no connection or a Supabase problem): the message and a retry
        <View style={styles.loadError}>
          <Text role="alert" style={styles.errorText}>
            {COMMUNITY_LOAD_ERROR}
          </Text>
          <Pressable
            role="button"
            onPress={retry}
            style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
          >
            <Text style={styles.createText}>Try again</Text>
          </Pressable>
        </View>
      ) : shown.length === 0 ? (
        // Nothing to show: the sad mascot, and an invitation to make the first deck.
        <View style={styles.empty}>
          <Image
            source={require("@/assets/images/mascot-sad.png")}
            style={styles.emptyMascot}
            contentFit="contain"
            accessibilityIgnoresInvertColors
          />
          <Text style={styles.emptyText}>No decks have been created related to this search.</Text>
          <Text style={styles.emptyPrompt}>Want to be the first?</Text>
          <Pressable
            role="button"
            onPress={() => router.navigate("/create")}
            style={({ pressed }) => [styles.createButton, pressed && styles.pressed]}
          >
            <Text style={styles.createText}>Create New Deck</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.deckList}>
          {shown.map((deck) => {
            const isMine = deck.ownerId === userId;
            return (
              <Pressable
                key={deck.id}
                // Screen readers: what opening it does. (No role="button": on web
                // that makes a <button>, and the + button inside can't be nested in one.)
                accessibilityLabel={`Open ${deck.title}`}
                onPress={() => open(deck)}
                style={({ pressed }) => [styles.deckCard, pressed && styles.pressed]}
              >
                {/* Date and name on the left, + in the top-right corner */}
                <View style={styles.deckTop}>
                  <View style={styles.deckHeading}>
                    <Text style={styles.deckDate}>{monthYear(deck.createdAt)}</Text>
                    <Text style={styles.deckTitle}>{deck.title}</Text>
                  </View>
                  {/* Add to your library: opens "Add to…" (not shown on your own decks) */}
                  {!isMine && (
                    <Pressable
                      role="button"
                      accessibilityLabel={`Add ${deck.title} to your library`}
                      onPress={() => setAddingSetId(deck.id)}
                      hitSlop={8}
                      style={styles.addButton}
                    >
                      <AddIcon color={WHITE} size={18} />
                    </Pressable>
                  )}
                </View>
                <View style={styles.deckDetails}>
                  {deck.description !== "" && (
                    <Text style={styles.deckDetail}>{deck.description}</Text>
                  )}
                  {/* "12 Cards · Created by Name" (or "You"), with the name in bold */}
                  <Text style={styles.deckDetail}>
                    {deck.cardCount} {deck.cardCount === 1 ? "Card" : "Cards"}
                    {(isMine || deck.ownerName !== "") && (
                      <>
                        {" · Created by "}
                        <Text style={styles.deckDetailBold}>{isMine ? "You" : deck.ownerName}</Text>
                      </>
                    )}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1, // not flex: 1, so long lists scroll
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 24,
    gap: 24,
  },
  // So the last ranks can scroll up past the "Your standing" bar
  roomForStanding: {
    paddingBottom: 160,
  },
  // Library / Leaderboard switch
  switcher: {
    flexDirection: "row",
    padding: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: ORANGE_100,
    backgroundColor: WHITE,
  },
  switchOption: {
    flex: 1,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 10,
  },
  switchOptionSelected: {
    backgroundColor: ORANGE,
  },
  switchText: {
    color: ORANGE,
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 16,
  },
  switchTextSelected: {
    color: WHITE,
  },
  library: {
    gap: 24,
  },
  title: {
    color: "#000000",
    fontFamily: "Inter_600SemiBold",
    fontSize: 28,
    lineHeight: 34,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    height: 48,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ORANGE_100,
    backgroundColor: WHITE,
  },
  searchBoxFilled: {
    borderColor: "#E5E7EA",
  },
  searchInput: {
    flex: 1,
    height: 24,
    padding: 0,
    color: TEXT_BLACK,
    fontFamily: "Inter_400Regular",
    fontSize: 16,
  },
  sectionLabel: {
    marginBottom: -8, // sits closer to the list than the 24 gap
    color: "#A0958C",
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 20,
  },
  deckList: {
    gap: 12,
  },
  deckCard: {
    gap: 24,
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: ORANGE_100,
    backgroundColor: WHITE,
  },
  // Date + name on the left, + on the right
  deckTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  deckHeading: {
    flex: 1, // long names wrap beside the +
    gap: 4,
  },
  // "Nov 2026" (Text Font/C1. Caption)
  deckDate: {
    color: "rgba(0, 0, 0, 0.40)",
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    lineHeight: 16,
  },
  deckTitle: {
    color: "#000000",
    fontFamily: "Inter_600SemiBold",
    fontSize: 24,
    lineHeight: 28,
  },
  addButton: {
    width: 24,
    height: 24,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 6,
    backgroundColor: ADD_ORANGE,
  },
  deckDetails: {
    gap: 4,
  },
  // Description and "12 Cards · Created by Name" (Text Font/C1. Caption)
  deckDetail: {
    color: "rgba(0, 0, 0, 0.70)",
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    lineHeight: 16,
  },
  // The creator's name (or "You"), bold
  deckDetailBold: {
    fontFamily: "Inter_700Bold",
  },
  pressed: {
    opacity: 0.8,
  },
  spinner: {
    marginTop: 24,
  },
  // The load error message with Try again under it
  loadError: {
    alignItems: "flex-start",
    gap: 16,
  },
  // Same orange button as Create New Deck below, sized to its text
  retryButton: {
    height: 40,
    paddingHorizontal: 24,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    backgroundColor: ORANGE,
  },
  errorText: {
    color: "#C62828",
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    lineHeight: 18,
  },
  // No decks / no search results
  empty: {
    alignItems: "center",
    marginTop: 40,
    paddingHorizontal: 24,
  },
  emptyMascot: {
    width: 170,
    aspectRatio: 400 / 338, // the image's own shape
  },
  emptyText: {
    marginTop: 32,
    color: "#A0958C",
    textAlign: "center",
    fontFamily: "Inter_500Medium",
    fontSize: 16,
    lineHeight: 20,
  },
  emptyPrompt: {
    marginTop: 20,
    color: "#4A1F3D",
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
    lineHeight: 20,
  },
  createButton: {
    height: 40,
    marginTop: 24,
    paddingHorizontal: 24,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    backgroundColor: ORANGE,
  },
  createText: {
    color: WHITE,
    textAlign: "center",
    fontFamily: "Inter_600SemiBold",
    fontSize: 14,
    lineHeight: 16,
  },
});
