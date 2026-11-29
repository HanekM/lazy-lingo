import Ionicons from "@expo/vector-icons/Ionicons";
import { useMutation, useQuery } from "convex/react";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import Animated, { cubicBezier, Easing, Keyframe, useReducedMotion, type CSSAnimationProperties } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { isLearned } from "@convex/lib/progress";
import { Beach } from "@/lib/Beach";
import { BANNER_IN, BANNER_OUT, POP, QUESTION_IN, QUESTION_OUT, SHAKE, stagger, unlessReduced } from "@/lib/motion";
import { isNextLetter, letters, pickOptions, spellWords, ROUND_ICONS, ROUND_PROMPTS, ROUNDS, shuffle, type Round } from "@/lib/session";
import { sfx } from "@/lib/sfx";
import { speak } from "@/lib/speak";
import { Button, C, F, IconButton, ProgressBar, s, T, tx } from "@/lib/ui";

type SessionData = NonNullable<ReturnType<typeof useSessionQuery>>;
type Word = SessionData["words"][number];
type Summary = { term: string; from: number; to: number }[];
type Feedback = { ok: boolean; title: string; detail?: string };

const PRAISE = ["Nice!", "Great job!", "Correct!", "Well done!", "Exactly!"];
const praise = () => PRAISE[Math.floor(Math.random() * PRAISE.length)];
const display = (w: Word) => (w.article ? `${w.article} ${w.term}` : w.term);

// Letters land in the answer with a small grow, never from nothing.
const LETTER_IN = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.85 }] },
  100: { opacity: 1, transform: [{ scale: 1 }], easing: Easing.bezier(0.23, 1, 0.32, 1) },
}).duration(160);

// The trophy arrives with a little overshoot: celebration is the one place bounce belongs.
const TROPHY_IN = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.8 }] },
  60: { opacity: 1, transform: [{ scale: 1.08 }] },
  100: { opacity: 1, transform: [{ scale: 1 }] },
}).duration(520);

function useSessionQuery() {
  const p = useLocalSearchParams<{ courseId: Id<"courses">; size: string; now: string }>();
  return useQuery(api.words.pickSession, { courseId: p.courseId, size: Number(p.size), now: Number(p.now) });
}

export default function SessionScreen() {
  const live = useSessionQuery();
  // Snapshot once: the query re-runs after finishSession and would empty the screen.
  const [data, setData] = useState<SessionData | null>(null);
  useEffect(() => {
    if (live && !data) setData(live);
  }, [live, data]);
  if (!data)
    return (
      <View style={[s.page, { justifyContent: "center" }]}>
        <ActivityIndicator color={C.sea} />
      </View>
    );
  return <Session data={data} />;
}

const eligible = (round: Round, words: Word[]) => (round === "picture" ? words.filter((w) => w.imageUrl) : words);
// No pictures in this lesson → the picture round becomes matching words to translations.
const lessonRounds = (words: Word[]) =>
  ROUNDS.map((r): Round => (r === "picture" && !eligible(r, words).length ? "match" : r)).filter((r) => eligible(r, words).length > 0);

function Session({ data }: { data: SessionData }) {
  const { words, pool, learn } = data;
  const insets = useSafeAreaInsets();
  const byId = useMemo(() => new Map(words.map((w) => [w._id, w])), [words]);
  const rounds = useMemo(() => lessonRounds(words), [words]);
  const totalSteps = useMemo(() => rounds.reduce((n, r) => n + eligible(r, words).length, 0), [rounds, words]);
  const [roundIdx, setRoundIdx] = useState(0);
  const [queue, setQueue] = useState<Id<"words">[]>(() => shuffle(eligible(rounds[0], words)).map((w) => w._id));
  const [errors, setErrors] = useState<Record<string, number>>({});
  const [turn, setTurn] = useState(0); // remounts the question on every step
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const finish = useMutation(api.words.finishSession);

  const round = rounds[roundIdx];
  const word = byId.get(queue[0]);
  const doneBefore = rounds.slice(0, roundIdx).reduce((n, r) => n + eligible(r, words).length, 0);
  const doneHere = round ? eligible(round, words).length - new Set(queue).size : 0;
  // The bar moves the moment an answer is right, not when Continue is tapped.
  const progress = (doneBefore + doneHere + (feedback?.ok ? 1 : 0)) / totalSteps;

  async function save(errs: Record<string, number>) {
    setSaving(true);
    setSaveError(false);
    try {
      setSummary(await finish({ results: words.map((w) => ({ wordId: w._id, errors: errs[w._id] ?? 0 })) }));
      sfx.complete();
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  }

  // Answer → sound + banner. The banner's Continue moves on.
  function answer(ok: boolean, detail?: string) {
    if (!word || feedback) return;
    if (ok) sfx.correct();
    else sfx.wrong();
    if (!ok) setErrors((e) => ({ ...e, [word._id]: (e[word._id] ?? 0) + 1 }));
    setFeedback({ ok, title: ok ? praise() : "Not quite", detail });
  }

  function next() {
    if (word && feedback) advance(feedback.ok);
  }

  // Skipping a spelling counts neither as right nor wrong; the word just moves on.
  function skip() {
    if (word && !feedback) advance(true);
  }

  function advance(ok: boolean) {
    if (!word) return;
    moveOn(ok ? queue.slice(1) : [...queue.slice(1), word._id]); // a miss comes back at the end of the round
  }

  // Matching: each pair is checked on its own; a wrong pair is one error for the word on the left.
  function matchPair(id: Id<"words">, ok: boolean) {
    if (ok) sfx.correct();
    else return sfx.wrong(), setErrors((e) => ({ ...e, [id]: (e[id] ?? 0) + 1 }));
    speak(byId.get(id)!, learn);
    const rest = queue.filter((q) => q !== id);
    setQueue(rest.length ? rest : queue); // keep the round on screen until the last pair settles
    if (!rest.length) setTimeout(() => moveOn([]), 600);
  }

  function moveOn(rest: Id<"words">[]) {
    setFeedback(null);
    setTurn((t) => t + 1);
    if (rest.length) return setQueue(rest);
    if (roundIdx + 1 < rounds.length) {
      setRoundIdx(roundIdx + 1);
      return setQueue(shuffle(eligible(rounds[roundIdx + 1], words)).map((w) => w._id));
    }
    setQueue([]);
    save(errors);
  }

  function quit() {
    if (turn === 0 && !feedback) return router.back();
    Alert.alert("Quit this lesson?", "Your answers in this lesson won't be saved.", [
      { text: "Keep learning", style: "cancel" },
      { text: "Quit", style: "destructive", onPress: () => router.back() },
    ]);
  }

  if (!word || summary || saving || saveError)
    return <Complete summary={summary} saving={saving} saveError={saveError} retry={() => save(errors)} words={words.length} steps={totalSteps} errors={errors} />;

  const detailFor = (ok: boolean) => (ok ? `${display(word)} = ${word.translation}` : `Correct answer: ${display(word)} = ${word.translation}`);

  return (
    <View style={[s.page, { paddingTop: insets.top + 8 }]}>
      <View style={[s.body, { flexDirection: "row", alignItems: "center", gap: 12 }]}>
        <IconButton name="close" label="Quit lesson" size={40} bg="transparent" tint={C.inkSoft} onPress={quit} />
        <View style={{ flex: 1 }}>
          <ProgressBar value={progress} color={C.leaf} height={16} />
        </View>
      </View>

      <Animated.View key={turn} entering={QUESTION_IN} exiting={QUESTION_OUT} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={[s.body, { paddingTop: 20, paddingBottom: 220 }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Ionicons name={ROUND_ICONS[round]} size={18} color={C.sea} />
            <Text style={[T.label, { color: C.sea }]}>{ROUND_PROMPTS[round]}</Text>
          </View>

          {round === "translate" && (
            <Choice
              prompt={<Prompt word={word} learn={learn} />}
              correct={word.translation}
              options={pickOptions(word.translation, pool.map((p) => p.translation))}
              locked={!!feedback}
              onPick={(ok) => {
                setTimeout(() => speak(word, learn), 250); // hear the word as you answer, after the chime
                answer(ok, detailFor(ok));
              }}
            />
          )}
          {round === "picture" && (
            <Choice
              prompt={<Prompt word={word} learn={learn} />}
              correct={word.imageUrl!}
              options={pickOptions(word.imageUrl!, pool.map((p) => p.imageUrl ?? ""))}
              images
              locked={!!feedback}
              onPick={(ok) => answer(ok, ok ? `${display(word)} = ${word.translation}` : `That was not ${display(word)} (${word.translation}).`)}
            />
          )}
          {round === "match" && <Match words={words} onPair={matchPair} />}
          {round === "spell" && <Spell word={word} learn={learn} locked={!!feedback} onSkip={skip} onDone={(ok) => answer(ok, ok ? display(word) : `Spelled: ${display(word)}`)} />}
          {round === "listen" && (
            <Choice
              prompt={<Listen word={word} learn={learn} />}
              correct={word.term}
              options={pickOptions(word.term, pool.map((p) => p.term))}
              wordOptions
              locked={!!feedback}
              onPick={(ok) => answer(ok, detailFor(ok))}
            />
          )}
        </ScrollView>
      </Animated.View>

      {feedback && <Banner feedback={feedback} onContinue={next} bottom={insets.bottom} />}
    </View>
  );
}

function Banner({ feedback, onContinue, bottom }: { feedback: Feedback; onContinue: () => void; bottom: number }) {
  const reduced = useReducedMotion();
  const tint = feedback.ok ? C.leafTint : C.coralTint;
  const ink = feedback.ok ? C.leafEdge : C.coralEdge;
  return (
    <Animated.View
      entering={BANNER_IN}
      exiting={BANNER_OUT}
      accessibilityLiveRegion="assertive"
      style={{ position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: tint, paddingTop: 18, paddingHorizontal: 16, paddingBottom: bottom + 16, gap: 14, borderTopLeftRadius: 24, borderTopRightRadius: 24 }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Animated.View style={[{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.surface, alignItems: "center", justifyContent: "center" }, unlessReduced(reduced, feedback.ok ? POP : SHAKE)]}>
          <Ionicons name={feedback.ok ? "checkmark" : "close"} size={28} color={ink} />
        </Animated.View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.display, fontSize: 20, color: ink }}>{feedback.title}</Text>
          {feedback.detail && <Text style={{ fontFamily: F.uiBold, fontSize: 15, color: ink }}>{feedback.detail}</Text>}
        </View>
      </View>
      <Button title="Continue" tone={feedback.ok ? "leaf" : "coral"} onPress={onContinue} />
    </Animated.View>
  );
}

function Prompt({ word, learn }: { word: Word; learn: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 14, marginVertical: 18 }}>
      <IconButton name="volume-high" label={`Hear ${word.term}`} size={52} onPress={() => speak(word, learn)} />
      <Text style={[T.wordBig, { flex: 1 }]}>
        {word.article ? <Text style={{ color: C.inkSoft }}>{word.article} </Text> : null}
        {word.term}
      </Text>
    </View>
  );
}

function Listen({ word, learn }: { word: Word; learn: string }) {
  useEffect(() => speak(word, learn), [word, learn]);
  return (
    <View style={{ alignItems: "center", gap: 10, marginVertical: 22 }}>
      <Button title="Play again" icon="volume-high" onPress={() => speak(word, learn)} style={{ minWidth: 200 }} />
    </View>
  );
}

// Multiple choice. Options are fixed per mount (the parent remounts per question).
function Choice({ prompt, correct, options, images, wordOptions, locked, onPick }: {
  prompt: ReactNode; correct: string; options: string[]; images?: boolean; wordOptions?: boolean; locked: boolean; onPick: (ok: boolean) => void;
}) {
  const reduced = useReducedMotion();
  const [opts] = useState(options);
  const [picked, setPicked] = useState<string | null>(null);

  function pick(o: string) {
    if (picked || locked) return;
    setPicked(o);
    onPick(o === correct);
  }

  const state = (o: string) => (!picked ? "idle" : o === correct ? "right" : o === picked ? "wrong" : "idle");
  const look = {
    idle: { border: C.line, bg: C.surface, text: C.ink },
    right: { border: C.leaf, bg: C.leafTint, text: C.leafEdge },
    wrong: { border: C.coral, bg: C.coralTint, text: C.coralEdge },
  } as const;

  return (
    <View style={{ gap: 12 }}>
      {prompt}
      <View style={images ? { flexDirection: "row", flexWrap: "wrap", gap: 12, justifyContent: "center" } : { gap: 10 }}>
        {opts.map((o, i) => {
          const st = state(o);
          const l = look[st];
          return (
            <Animated.View key={o} entering={stagger(i)} style={images ? { width: "47%" } : undefined}>
              <Pressable accessibilityRole="button" accessibilityLabel={images ? `Picture ${i + 1}` : o} accessibilityState={{ selected: picked === o }} onPress={() => pick(o)}>
                {({ pressed }) => (
                  <Animated.View
                    style={[
                      s.card,
                      { borderColor: l.border, backgroundColor: l.bg, transform: [{ scale: pressed && !picked ? 0.97 : 1 }] },
                      images ? { padding: 6 } : { minHeight: 58, justifyContent: "center", paddingVertical: 12 },
                      tx.press,
                      unlessReduced(reduced, st === "right" ? POP : st === "wrong" ? SHAKE : undefined),
                    ]}
                  >
                    {images ? (
                      <Image source={{ uri: o }} style={{ width: "100%", aspectRatio: 1, borderRadius: 14, backgroundColor: C.line }} />
                    ) : (
                      <Text style={[wordOptions ? T.word : T.bodyBold, { textAlign: "center", color: l.text, fontSize: 18 }]}>{o}</Text>
                    )}
                  </Animated.View>
                )}
              </Pressable>
            </Animated.View>
          );
        })}
      </View>
    </View>
  );
}

/** Words on the left, translations on the right, both shuffled. Tap one of each; a right pair turns green and settles. */
function Match({ words, onPair }: { words: Word[]; onPair: (id: Id<"words">, ok: boolean) => void }) {
  const reduced = useReducedMotion();
  const [left] = useState(() => shuffle(words));
  const [right] = useState(() => shuffle(words));
  const [sel, setSel] = useState<{ l?: Id<"words">; r?: Id<"words"> }>({});
  const [done, setDone] = useState<Id<"words">[]>([]);
  const [wrong, setWrong] = useState<{ l: Id<"words">; r: Id<"words">; n: number } | null>(null);

  function pick(side: "l" | "r", id: Id<"words">) {
    if (done.includes(id)) return;
    const next = { ...sel, [side]: id };
    if (!next.l || !next.r) return sfx.tap(), setSel(next);
    setSel({});
    const ok = next.l === next.r;
    if (ok) setDone((d) => [...d, next.l!]);
    else setWrong((w) => ({ l: next.l!, r: next.r!, n: (w?.n ?? 0) + 1 }));
    onPair(next.l, ok);
  }

  const column = (side: "l" | "r", list: Word[]) => (
    <View style={{ flex: 1, gap: 10 }}>
      {list.map((w, i) => {
        const matched = done.includes(w._id);
        const selected = sel[side] === w._id;
        const shaking = wrong?.[side] === w._id;
        const border = matched ? C.leaf : selected ? C.sea : shaking ? C.coral : C.line;
        const bg = matched ? C.leafTint : selected ? C.seaTint : C.surface;
        const label = side === "l" ? display(w) : w.translation;
        return (
          <Animated.View key={shaking ? `${w._id}-${wrong.n}` : w._id} entering={stagger(i)}>
            <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected, disabled: matched }} disabled={matched} onPress={() => pick(side, w._id)}>
              {({ pressed }) => (
                <Animated.View
                  style={[
                    s.card,
                    { minHeight: 56, paddingVertical: 10, paddingHorizontal: 10, justifyContent: "center", borderColor: border, backgroundColor: bg, opacity: matched ? 0.55 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] },
                    tx.press,
                    shaking ? unlessReduced(reduced, SHAKE) : undefined,
                  ]}
                >
                  <Text style={[side === "l" ? T.word : T.bodyBold, { fontSize: 16, lineHeight: 21, textAlign: "center", color: matched ? C.leafEdge : C.ink }]}>{label}</Text>
                </Animated.View>
              )}
            </Pressable>
          </Animated.View>
        );
      })}
    </View>
  );

  return (
    <View style={{ flexDirection: "row", gap: 10, paddingTop: 12 }}>
      {column("l", left)}
      {column("r", right)}
    </View>
  );
}

function Spell({ word, learn, locked, onDone, onSkip }: { word: Word; learn: string; locked: boolean; onDone: (ok: boolean) => void; onSkip: () => void }) {
  const reduced = useReducedMotion();
  const { width } = useWindowDimensions();
  const target = letters(word.term);
  const groups = useMemo(() => spellWords(word.term), [word.term]);
  const [tiles] = useState(() => shuffle(target.map((ch, i) => ({ ch, i }))));
  const [used, setUsed] = useState<number[]>([]);
  const [mistake, setMistake] = useState(false);
  const [wrong, setWrong] = useState<{ i: number; n: number } | null>(null);
  const complete = used.length === target.length;
  // Each word stays on one line, so long words get narrower slots instead of breaking mid-word.
  const longest = Math.max(...groups.map((g) => g.length));
  const slot = Math.max(20, Math.min(34, Math.floor((width - 40) / longest) - 4));

  function tap(t: { ch: string; i: number }) {
    if (used.includes(t.i) || complete || locked) return;
    if (!isNextLetter(word.term, used.length, t.ch)) {
      setMistake(true);
      setWrong((w) => ({ i: t.i, n: (w?.n ?? 0) + 1 }));
      sfx.nudge();
      return;
    }
    sfx.tap();
    const next = [...used, t.i];
    setUsed(next);
    if (next.length === target.length) {
      speak(word, learn);
      onDone(!mistake);
    }
  }

  function reveal() {
    if (complete || locked) return;
    setUsed(target.map((_, i) => i));
    speak(word, learn);
    onDone(false);
  }

  const letterStyle = { fontFamily: F.letters, fontSize: slot < 30 ? 22 : 26, lineHeight: 34 };

  return (
    <View style={{ gap: 18, alignItems: "center", paddingTop: 8 }}>
      {word.imageUrl && <Image source={{ uri: word.imageUrl }} style={{ width: 128, height: 128, borderRadius: 20, backgroundColor: C.line }} />}
      <Text style={T.h2}>{word.translation}</Text>

      <View accessibilityLabel={`Your answer: ${target.slice(0, used.length).join("")}`} style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignItems: "center", columnGap: 18, rowGap: 10, minHeight: 52 }}>
        {word.article ? <Text style={[T.word, { color: C.inkSoft }]}>{word.article}</Text> : null}
        {groups.map((g, gi) => (
          <View key={gi} style={{ flexDirection: "row", gap: 4 }}>
            {g.map(({ ch, slot: i }, ci) =>
              i === null ? (
                <View key={ci} style={{ height: 48, justifyContent: "center" }}>
                  <Text style={[letterStyle, { color: C.inkSoft }]}>{ch}</Text>
                </View>
              ) : (
                <View key={ci} style={{ width: slot, height: 48, borderBottomWidth: 3, borderColor: i < used.length ? (complete ? C.leaf : C.sea) : C.line, alignItems: "center", justifyContent: "center" }}>
                  {i < used.length && (
                    <Animated.Text entering={LETTER_IN} style={[letterStyle, { color: complete ? C.leafEdge : C.ink }]}>
                      {target[i]}
                    </Animated.Text>
                  )}
                </View>
              ),
            )}
          </View>
        ))}
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
        {tiles.map((t) => {
          const gone = used.includes(t.i);
          const shaking = wrong?.i === t.i;
          return (
            <Pressable key={shaking ? `${t.i}-${wrong.n}` : t.i} accessibilityRole="button" accessibilityLabel={`Letter ${t.ch}`} disabled={gone} onPress={() => tap(t)}>
              {({ pressed }) => (
                <Animated.View
                  style={[
                    { width: 50, height: 56, borderRadius: 14, borderWidth: 2, borderBottomWidth: 4, alignItems: "center", justifyContent: "center" },
                    { backgroundColor: gone ? C.line : C.surface, borderColor: shaking ? C.coral : C.line, opacity: gone ? 0.5 : 1, transform: [{ translateY: pressed && !gone ? 2 : 0 }] },
                    tx.press,
                    shaking ? unlessReduced(reduced, SHAKE) : undefined,
                  ]}
                >
                  {!gone && <Text style={{ fontFamily: F.letters, fontSize: 26, lineHeight: 34, color: C.ink }}>{t.ch}</Text>}
                </Animated.View>
              )}
            </Pressable>
          );
        })}
      </View>
      {!complete && !locked && (
        <View style={{ flexDirection: "row", gap: 10, alignSelf: "stretch" }}>
          <Button title="Show me" tone="white" onPress={reveal} style={{ flex: 1 }} />
          <Button title="Skip" icon="play-skip-forward" tone="white" onPress={onSkip} style={{ flex: 1 }} />
        </View>
      )}
    </View>
  );
}

/** One burst of falling confetti, pure CSS keyframes on the UI thread. Skipped under Reduce Motion. */
function Confetti() {
  const { width, height } = useWindowDimensions();
  const pieces = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => {
        const drift = (Math.random() - 0.5) * 120;
        return {
          left: Math.random() * width,
          color: [C.sea, C.leaf, C.sun, C.coral, C.seaLight][i % 5],
          size: 7 + Math.random() * 6,
          style: {
            animationName: {
              from: { opacity: 1, transform: [{ translateY: -30 }, { translateX: 0 }, { rotate: "0deg" }] },
              "80%": { opacity: 1 },
              to: { opacity: 0, transform: [{ translateY: height * 0.75 }, { translateX: drift }, { rotate: `${360 + Math.random() * 360}deg` }] },
            },
            animationDuration: `${1300 + Math.random() * 900}ms`,
            animationDelay: `${Math.random() * 250}ms`,
            animationTimingFunction: cubicBezier(0.25, 0.46, 0.45, 0.94),
            animationFillMode: "both",
          } satisfies CSSAnimationProperties as CSSAnimationProperties,
        };
      }),
    [width, height],
  );
  return (
    <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {pieces.map((p, i) => (
        <Animated.View key={i} style={[{ position: "absolute", top: 0, left: p.left, width: p.size, height: p.size * 1.6, borderRadius: 2, backgroundColor: p.color }, p.style]} />
      ))}
    </View>
  );
}

function Complete({ summary, saving, saveError, retry, words, steps, errors }: {
  summary: Summary | null; saving: boolean; saveError: boolean; retry: () => void; words: number; steps: number; errors: Record<string, number>;
}) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const misses = Object.values(errors).reduce((a, b) => a + b, 0);
  const accuracy = Math.round((steps / (steps + misses)) * 100);
  const learnedNow = summary?.filter((r) => isLearned(r.to) && !isLearned(r.from)).length ?? 0;

  if (!summary)
    return (
      <View style={[s.page, s.body, { justifyContent: "center", alignItems: "stretch", gap: 16 }]}>
        {saving && <ActivityIndicator color={C.sea} />}
        {saveError && (
          <>
            <Text style={[T.h2, { textAlign: "center" }]}>Couldn't save your lesson</Text>
            <Text style={[T.muted, { textAlign: "center" }]}>Check your connection, then try again. Your answers are kept.</Text>
            <Button title="Try again" onPress={retry} />
          </>
        )}
      </View>
    );

  return (
    <View style={s.page}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        <Beach height={250}>
          <Animated.View entering={TROPHY_IN} style={{ alignSelf: "center", marginTop: 16, width: 104, height: 104, borderRadius: 52, backgroundColor: C.sun, borderBottomWidth: 6, borderColor: C.sunEdge, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="trophy" size={52} color="#fff" />
          </Animated.View>
          <Text style={[T.hero, { textAlign: "center", marginTop: 8 }]}>Lesson complete!</Text>
        </Beach>
        <View style={[s.body, { marginTop: -24, gap: 16 }]}>
        <View style={{ flexDirection: "row", gap: 10 }}>
          {[
            { label: "Words", value: String(words), color: C.sea },
            { label: "Accuracy", value: `${accuracy}%`, color: C.leaf },
            { label: "Learned", value: String(learnedNow), color: C.sun },
          ].map((stat, i) => (
            <Animated.View key={stat.label} entering={stagger(i + 2)} style={{ flex: 1, borderRadius: 18, borderWidth: 2, borderBottomWidth: 4, borderColor: stat.color, overflow: "hidden" }}>
              <Text style={{ fontFamily: F.uiHeavy, fontSize: 13, color: "#fff", backgroundColor: stat.color, textAlign: "center", paddingVertical: 4 }}>{stat.label}</Text>
              <Text style={{ fontFamily: F.display, fontSize: 24, color: C.ink, textAlign: "center", paddingVertical: 10, backgroundColor: C.surface }}>{stat.value}</Text>
            </Animated.View>
          ))}
        </View>

        <View style={{ gap: 8 }}>
          {summary.map((r, i) => {
            const up = r.to > r.from;
            const newlyLearned = isLearned(r.to) && !isLearned(r.from);
            return (
              <Animated.View key={r.term} entering={stagger(i + 5)} style={[s.card, { borderColor: C.line, backgroundColor: C.surface, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 }]}>
                <Ionicons name={newlyLearned ? "star" : up ? "arrow-up-circle" : "refresh-circle"} size={24} color={newlyLearned ? C.sun : up ? C.leaf : C.coral} />
                <Text style={[T.word, { flex: 1 }]}>{r.term}</Text>
                <Text style={T.label}>{newlyLearned ? "Learned" : up ? `Level ${r.to}` : "Again soon"}</Text>
              </Animated.View>
            );
          })}
        </View>
        <Button title="Continue" tone="leaf" onPress={() => router.back()} />
        </View>
      </ScrollView>
      {!reduced && <Confetti />}
    </View>
  );
}
