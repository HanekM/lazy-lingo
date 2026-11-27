import Ionicons from "@expo/vector-icons/Ionicons";
import { useQuery } from "convex/react";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, Text } from "react-native";
import Animated from "react-native-reanimated";
import { api } from "@convex/_generated/api";
import { lang } from "@convex/lib/languages";
import { C, F, s, tx } from "./ui";

export const useCourses = () => useQuery(api.courses.mine);

export type Course = NonNullable<NonNullable<ReturnType<typeof useCourses>>["active"]>;

export const courseTitle = (c: { learn: string; native: string }) => `${lang(c.learn).name} from ${lang(c.native).name}`;

/** Flag pill for the active course; opens the course list. */
export function CourseChip({ course }: { course: Course }) {
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Course: ${courseTitle(course)}. Change course`}
      onPress={() => router.push("/courses")}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      hitSlop={6}
      style={{ alignSelf: "flex-start" }}
    >
      <Animated.View
        style={[
          { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: C.surface, borderWidth: 2, borderColor: C.line, borderRadius: 14, paddingHorizontal: 12, minHeight: 40, transform: [{ scale: pressed ? 0.97 : 1 }] },
          tx.press,
        ]}
      >
        <Text style={{ fontSize: 20 }}>{lang(course.learn).flag}</Text>
        <Text style={{ fontFamily: F.uiHeavy, fontSize: 15, color: C.ink }}>{lang(course.learn).name}</Text>
        <Ionicons name="chevron-down" size={16} color={C.inkSoft} />
      </Animated.View>
    </Pressable>
  );
}
