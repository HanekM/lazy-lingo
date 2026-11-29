import { useQuery } from "convex/react";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { LinearTransition, useReducedMotion, type CSSAnimationProperties } from "react-native-reanimated";
import { api } from "@convex/_generated/api";
import { lang } from "@convex/lib/languages";
import { isLearned, MAX_LEVEL } from "@convex/lib/progress";
import { Beach } from "@/lib/Beach";
import { CourseChip, useCourses, type Course } from "@/lib/course";
import { unlessReduced } from "@/lib/motion";
import { speak } from "@/lib/speak";
import { Button, C, Card, F, Field, IconButton, LevelPips, ProgressBar, s, Segments, T, Thumb, tx } from "@/lib/ui";
import { WordSheet } from "@/lib/WordSheet";

type Filter = "all" | "learning" | "learned";
type Sort = "oldest" | "newest" | "az" | "za";
type W = { term: string; _creationTime: number };
const SORTS: Record<Sort, (a: W, b: W) => number> = {
  oldest: (a, b) => a._creationTime - b._creationTime,
  newest: (a, b) => b._creationTime - a._creationTime,
  az: (a, b) => a.term.localeCompare(b.term),
  za: (a, b) => b.term.localeCompare(a.term),
};

const ROW_REFLOW = LinearTransition.duration(200); // closes the gap when a word is deleted or filtered out

export default function Words() {
  const course = useCourses()?.active;
  return course ? <WordList course={course} /> : null;
}

function WordList({ course }: { course: Course }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("oldest");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  // One query for the whole course; the filter runs on the phone, so switching tabs is instant.
  const words = useQuery(api.words.list, { courseId: course._id });
  const open = words?.find((w) => w._id === openId) ?? null;

  const shown = useMemo(() => {
    const needle = q.trim().toLocaleLowerCase();
    return [...(words ?? [])]
      .filter((w) => filter === "all" || isLearned(w.level) === (filter === "learned"))
      .filter((w) => !needle || w.term.toLocaleLowerCase().includes(needle) || w.translation.toLocaleLowerCase().includes(needle))
      .sort(SORTS[sort]);
  }, [words, q, filter, sort]);

  const counts = useMemo(() => {
    const learned = (words ?? []).filter((w) => isLearned(w.level)).length;
    return { all: words?.length ?? 0, learned, learning: (words?.length ?? 0) - learned };
  }, [words]);

  const header = (
    <View style={{ paddingBottom: 12 }}>
      <Beach height={190}>
        <CourseChip course={course} />
        <Text style={[T.hero, { marginTop: 6 }]}>{lang(course.learn).name}</Text>
        <Text style={[T.bodyBold, { color: C.skyInk }]}>
          {course.total === 0 ? "Your beach is empty" : `${course.total} words in your vocabulary`}
        </Text>
      </Beach>
      <View style={[s.body, { marginTop: course.total > 0 ? -34 : 12 }]}>
        {course.total > 0 && (
          <Card style={{ gap: 10, borderColor: C.line }}>
            <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
              <Text style={T.bodyBold}>
                {course.learned} of {course.total} words learned
              </Text>
              <Text style={[T.label, { color: C.sunEdge }]}>{Math.round((course.learned / course.total) * 100)}%</Text>
            </View>
            <ProgressBar value={course.learned / course.total} color={C.sun} />
          </Card>
        )}
        {course.total > 0 && (
          <>
            <Field placeholder="Search words" accessibilityLabel="Search words" value={q} onChangeText={setQ} autoCorrect={false} autoCapitalize="none" />
            <Segments<Filter>
              options={[
                { value: "all", label: `All ${counts.all}` },
                { value: "learning", label: `Learning ${counts.learning}` },
                { value: "learned", label: `Learned ${counts.learned}` },
              ]}
              value={filter}
              onChange={setFilter}
            />
            <Segments<Sort>
              options={[
                { value: "oldest", label: "Oldest" },
                { value: "newest", label: "Newest" },
                { value: "az", label: "A–Z" },
                { value: "za", label: "Z–A" },
              ]}
              value={sort}
              onChange={setSort}
            />
          </>
        )}
      </View>
    </View>
  );

  return (
    <>
      <Animated.FlatList
        style={s.page}
        data={shown}
        keyExtractor={(w) => w._id}
        ListHeaderComponent={header}
        itemLayoutAnimation={ROW_REFLOW}
        contentContainerStyle={{ paddingBottom: 32 }}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        ListEmptyComponent={
          <View style={[s.body, { paddingTop: 12, alignItems: "stretch" }]}>
            {!words ? (
              <Skeleton />
            ) : course.total === 0 ? (
              <Card style={{ gap: 12, alignItems: "center", paddingVertical: 28 }}>
                <Text style={T.h2}>No words yet</Text>
                <Text style={[T.muted, { textAlign: "center" }]}>Add words one by one, or let Claude or ChatGPT import a whole page from a photo.</Text>
                <Button title="Add a word" icon="add" onPress={() => router.push("/add")} style={{ alignSelf: "stretch" }} />
              </Card>
            ) : (
              <Text style={[T.muted, { textAlign: "center" }]}>
                {q ? `Nothing matches “${q}”.` : filter === "learned" ? "No learned words yet. Finish a lesson twice without mistakes." : "Every word here is learned."}
              </Text>
            )}
          </View>
        }
        renderItem={({ item: w }) => (
          <Pressable accessibilityHint="Opens the word's details" onPress={() => setOpenId(w._id)} style={{ marginHorizontal: 16 }}>
            {({ pressed }) => (
              <Animated.View style={[s.card, { borderColor: C.line, backgroundColor: C.surface, flexDirection: "row", alignItems: "center", gap: 12, transform: [{ scale: pressed ? 0.98 : 1 }] }, tx.press]}>
                <Thumb uri={w.imageUrl} label={w.term} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={T.word} numberOfLines={1}>
                    {w.article ? <Text style={{ color: C.inkSoft, fontFamily: F.uiBold }}>{w.article} </Text> : null}
                    {w.term}
                  </Text>
                  <Text style={T.muted} numberOfLines={1}>
                    {w.translation}
                  </Text>
                  <LevelPips level={w.level} max={MAX_LEVEL} learned={isLearned(w.level)} />
                </View>
                <IconButton name="volume-high" label={`Pronounce ${w.term}`} onPress={() => speak(w, course.learn)} />
              </Animated.View>
            )}
          </Pressable>
        )}
      />
      <WordSheet word={open} course={course} onClose={() => setOpenId(null)} />
    </>
  );
}

/** Placeholder rows while the list loads: a slow opacity pulse, still under Reduce Motion. */
function Skeleton() {
  const reduced = useReducedMotion();
  const pulse = unlessReduced(reduced, {
    animationName: { from: { opacity: 1 }, to: { opacity: 0.45 } },
    animationDuration: "800ms",
    animationIterationCount: "infinite",
    animationDirection: "alternate",
    animationTimingFunction: "ease-in-out",
  } satisfies CSSAnimationProperties);
  return (
    <View style={{ gap: 10 }} accessibilityLabel="Loading words">
      {[0, 1, 2, 3].map((i) => (
        <Animated.View key={i} style={[s.card, { borderColor: C.line, backgroundColor: C.surface, flexDirection: "row", alignItems: "center", gap: 12 }, pulse]}>
          <View style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: C.line }} />
          <View style={{ flex: 1, gap: 8 }}>
            <View style={{ width: `${60 - i * 8}%`, height: 16, borderRadius: 8, backgroundColor: C.line }} />
            <View style={{ width: "35%", height: 12, borderRadius: 6, backgroundColor: C.line }} />
          </View>
          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.line }} />
        </Animated.View>
      ))}
    </View>
  );
}
