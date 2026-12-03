import { ORANGE } from "@/constants/theme";
import { CommunityIcon, LibraryIcon, ProfileIcon } from "@/components/Icons";
import { askBeforeLeaving } from "@/utils/leaveGuard";
import { useSegments } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { PlatformPressable } from "expo-router/react-navigation";
import type { ComponentProps } from "react";
import { type ColorValue, StyleSheet, Text, View } from "react-native";

// Pages that aren't tabs themselves, and the tab they belong to. While one of
// them is open, its tab stays highlighted (e.g. Library while creating a deck).
const PARENT_TAB: Record<string, "library" | "community" | "profile"> = {
  index: "library",
  create: "library",
  preview: "library",
  editdeck: "library",
  communityDeck: "community",
  editProfile: "profile",
};

export default function TabsLayout() {
  // The page open right now, e.g. ["(tabs)", "create"] → "create".
  const segments = useSegments();
  const currentPage = segments[1] ?? "index";
  const highlightedTab = PARENT_TAB[currentPage] ?? currentPage;

  // Makes a tab look active (orange icon, label and top bar) whenever it's the
  // highlighted one, not only when its own page is open. The icon and label are
  // colored here, per tab, because the tab bar's tint colors come from the open
  // page and would turn every tab orange.
  const highlight = (tab: string, Icon: typeof LibraryIcon) => {
    const highlighted = highlightedTab === tab;
    return {
      tabBarIcon: ({ color }: { color: ColorValue }) => (
        <Icon color={highlighted ? ORANGE : color} />
      ),
      tabBarLabel: ({ color, children }: { color: ColorValue; children: string }) => (
        <Text style={[styles.tabLabel, { color: highlighted ? ORANGE : color }]}>{children}</Text>
      ),
      tabBarButton: (props: ComponentProps<typeof PlatformPressable>) => (
        <TabButton {...props} highlighted={highlighted} />
      ),
    };
  };

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // Label under each icon: gray when inactive, orange when active
        tabBarActiveTintColor: ORANGE,
        tabBarInactiveTintColor: "#6D717F", // Grey-500, same as the icon SVGs
        tabBarLabelStyle: styles.tabLabel,
        tabBarStyle: styles.tabBar,
        tabBarButton: (props) => <TabButton {...props} />,
      }}
      // Before switching tabs, let the current screen stop it if it has unsaved work
      // (Create asks whether to discard an unfinished deck).
      screenListeners={({ navigation, route }) => ({
        tabPress: (event) => {
          const state = navigation.getState();
          const currentRoute = state.routes[state.index].name;
          if (currentRoute === route.name) return;
          const stopped = askBeforeLeaving(currentRoute, () => navigation.navigate(route.name));
          if (stopped) event.preventDefault();
        },
      })}
    >
      {/* The three tabs, in order: Library, Community, Profile */}
      <Tabs.Screen
        name="library"
        options={{
          title: "Library",
          ...highlight("library", LibraryIcon),
        }}
      />
      <Tabs.Screen
        name="community"
        options={{
          title: "Community",
          ...highlight("community", CommunityIcon),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          ...highlight("profile", ProfileIcon),
        }}
      />
      {/* Hidden from the tab bar (href: null), but the tab bar still shows on these screens. */}
      {/* index only sends the app's start page on to Library. */}
      <Tabs.Screen name="index" options={{ title: "Home", href: null }} />
      {/* Create is opened from the "Create New Deck" button. */}
      <Tabs.Screen name="create" options={{ title: "Create Deck", href: null }} />
      <Tabs.Screen name="preview" options={{ title: "Preview Deck", href: null }} />
      <Tabs.Screen name="editdeck" options={{ title: "Edit Deck", href: null }} />
      {/* Read-only preview of someone else's public deck, opened from Community. */}
      <Tabs.Screen name="communityDeck" options={{ title: "Community Deck", href: null }} />
      {/* No tab bar here: the back arrow is the way out, so unsaved-name checks always run. */}
      <Tabs.Screen
        name="editProfile"
        options={{ title: "Edit Profile", href: null, tabBarStyle: { display: "none" } }}
      />
    </Tabs>
  );
}

// The default tab button, plus the orange bar along the top of the active tab.
// `highlighted` also shows the bar while one of the tab's own pages is open.
function TabButton({
  children,
  style,
  highlighted = false,
  ...props
}: ComponentProps<typeof PlatformPressable> & { highlighted?: boolean }) {
  const isActive = props["aria-selected"] || highlighted;

  return (
    <PlatformPressable {...props} style={style}>
      <View style={[styles.indicator, isActive && styles.indicatorActive]} />
      {children}
    </PlatformPressable>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: "#FAFAFB",
    borderTopWidth: 0,
  },
  tabLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    lineHeight: 20,
  },
  indicator: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 3,
  },
  indicatorActive: {
    backgroundColor: ORANGE,
  },
});
