import Ionicons from "@expo/vector-icons/Ionicons";
import { useMutation } from "convex/react";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@convex/_generated/api";
import { lang } from "@convex/lib/languages";
import { useCourses } from "@/lib/course";
import { stagger } from "@/lib/motion";
import { CoursePicker } from "@/lib/Onboarding";
import { Button, C, IconButton, ProgressBar, s, T, tx } from "@/lib/ui";

export default function Courses() {
  const data = useCourses();
  const setActive = useMutation(api.courses.setActive);
  const [adding, setAdding] = useState(false);
  const insets = useSafeAreaInsets();
  if (!data) return null;

  if (adding) return <CoursePicker initialNative={data.nativeLang} onDone={() => router.back()} onCancel={() => setAdding(false)} />;

  return (
    <View style={[s.page, { paddingTop: 16 }]}>
      <View style={[s.body, { flexDirection: "row", alignItems: "center", justifyContent: "space-between" }]}>
        <Text style={T.h1}>Your courses</Text>
        <IconButton name="close" label="Close" onPress={() => router.back()} size={40} bg={C.line} tint={C.ink} />
      </View>
      <ScrollView contentContainerStyle={[s.body, { paddingTop: 16, paddingBottom: insets.bottom + 24 }]}>
        {data.courses.map((c, i) => {
          const on = c._id === data.active?._id;
          return (
            <Animated.View key={c._id} entering={stagger(i)}>
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${lang(c.learn).name} from ${lang(c.native).name}`}
                onPress={async () => {
                  await setActive({ courseId: c._id });
                  router.back();
                }}
              >
                {({ pressed }) => (
                  <Animated.View
                    style={[
                      s.card,
                      { gap: 12, borderColor: on ? C.sea : C.line, backgroundColor: on ? C.seaTint : C.surface, transform: [{ scale: pressed ? 0.98 : 1 }] },
                      tx.press,
                    ]}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                      <Text style={{ fontSize: 34 }}>{lang(c.learn).flag}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={T.word}>{lang(c.learn).name}</Text>
                        <Text style={T.small}>
                          from {lang(c.native).flag} {lang(c.native).name}
                        </Text>
                      </View>
                      {on && <Ionicons name="checkmark-circle" size={26} color={C.sea} />}
                    </View>
                    <ProgressBar value={c.total ? c.learned / c.total : 0} color={C.sun} height={10} />
                    <Text style={T.small}>{c.total === 0 ? "No words yet" : `${c.learned} of ${c.total} words learned`}</Text>
                  </Animated.View>
                )}
              </Pressable>
            </Animated.View>
          );
        })}
        <Button title="Start a new course" icon="add" tone="white" onPress={() => setAdding(true)} style={{ marginTop: 4 }} />
      </ScrollView>
    </View>
  );
}
