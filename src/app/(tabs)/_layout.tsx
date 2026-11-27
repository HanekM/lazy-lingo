import Ionicons from "@expo/vector-icons/Ionicons";
import { router, Tabs } from "expo-router";
import { useEffect } from "react";
import { Pressable, type ColorValue, type PressableProps } from "react-native";
import { consumeReturnToSettings } from "@/lib/themePref";
import { C, F, type IconName } from "@/lib/ui";

// Filled icon when active, outline otherwise. Tabs are peers, so switching is instant (no slide).
const icon =
  (name: string) =>
  ({ color, focused }: { color: ColorValue; focused: boolean }) => (
    <Ionicons name={(focused ? name : `${name}-outline`) as IconName} size={24} color={color as string} />
  );

export default function TabLayout() {
  useEffect(() => {
    if (consumeReturnToSettings()) router.navigate("/settings");
  }, []);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: "none",
        tabBarActiveTintColor: C.sea,
        tabBarInactiveTintColor: C.inkSoft,
        tabBarLabelStyle: { fontFamily: F.uiHeavy, fontSize: 11, lineHeight: 14 },
        tabBarStyle: { backgroundColor: C.surface, borderTopColor: C.line, borderTopWidth: 1 },
        sceneStyle: { backgroundColor: C.bg },
        // Plain Pressable: no Android ripple spilling outside the bar.
        tabBarButton: ({ ref: _ref, href: _href, ...props }) => <Pressable {...(props as PressableProps)} />,
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Words", tabBarIcon: icon("book") }} />
      <Tabs.Screen name="learn" options={{ title: "Learn", tabBarIcon: icon("flash") }} />
      <Tabs.Screen name="add" options={{ title: "Add", tabBarIcon: icon("add-circle") }} />
      <Tabs.Screen name="settings" options={{ title: "You", tabBarIcon: icon("person-circle") }} />
    </Tabs>
  );
}
