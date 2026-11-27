import Ionicons from "@expo/vector-icons/Ionicons";
import { useQuery } from "convex/react";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@convex/_generated/api";
import { lang } from "@convex/lib/languages";
import { Beach } from "@/lib/Beach";
import { CourseChip, useCourses, type Course } from "@/lib/course";
import { ROUND_ICONS, ROUND_TITLES, ROUNDS } from "@/lib/session";
import { Button, C, Card, F, s, Segments, T } from "@/lib/ui";

export default function Learn() {
  const course = useCourses()?.active;
  return course ? <LearnCourse key={course._id} course={course} /> : null;
}

function LearnCourse({ course }: { course: Course }) {
  const insets = useSafeAreaInsets();
  const [size, setSize] = useState(7);
  const [now, setNow] = useState(Date.now);
  useFocusEffect(useCallback(() => setNow(Date.now()), []));
  const live = useQuery(api.words.pickSession, { courseId: course._id, size, now });
  // Keep showing the last answer while a new size/time loads, instead of flashing empty.
  const last = useRef(live);
  if (live !== undefined) last.current = live;
  const session = live ?? last.current;
  const due = session?.words.length ?? 0;

  return (
    <ScrollView style={s.page} contentContainerStyle={{ paddingBottom: 32 }}>
      <Beach height={230}>
        <CourseChip course={course} />
        <Text style={[T.label, { color: C.seaEdge, marginTop: 8 }]}>
          {lang(course.learn).flag} Today's lesson
        </Text>
        <Text style={T.hero}>{!session ? " " : due === 0 ? "All caught up" : due === 1 ? "1 word ready" : `${due} words ready`}</Text>
        <Text style={[T.body, { maxWidth: 260 }]}>
          {due === 0
            ? course.total === 0
              ? "Add a few words first, then come back here."
              : "Nothing is due right now. Reviews come back as you learn."
            : "About 3 minutes. One mistake or less levels a word up."}
        </Text>
      </Beach>
      <View style={[s.body, { marginTop: -30, gap: 16 }]}>
        <Button
          title="Start lesson"
          icon="play"
          tone="sun"
          disabled={due === 0}
          onPress={() => router.push({ pathname: "/session", params: { courseId: course._id, size: String(size), now: String(now) } })}
        />

      <View style={{ gap: 8 }}>
        <Text style={T.label}>Words per lesson</Text>
        <Segments options={[5, 7, 10].map((n) => ({ value: n, label: `${n} words` }))} value={size} onChange={setSize} />
      </View>

      <View style={{ gap: 8 }}>
        <Text style={T.label}>Each lesson has four rounds</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {ROUNDS.map((r) => (
            <Card key={r} style={{ flex: 1, alignItems: "center", gap: 8, paddingHorizontal: 6 }}>
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: C.seaTint, alignItems: "center", justifyContent: "center" }}>
                <Ionicons name={ROUND_ICONS[r]} size={22} color={C.sea} />
              </View>
              <Text style={[T.small, { textAlign: "center", fontFamily: F.uiBold, color: C.ink }]}>{ROUND_TITLES[r]}</Text>
            </Card>
          ))}
        </View>
      </View>
      </View>
    </ScrollView>
  );
}
