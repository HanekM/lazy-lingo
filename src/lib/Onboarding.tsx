import { useMutation } from "convex/react";
import { useState } from "react";
import { Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@convex/_generated/api";
import { DEFAULT_LEARN, DEFAULT_NATIVE, lang } from "@convex/lib/languages";
import { Beach } from "./Beach";
import { LanguagePicker } from "./LanguagePicker";
import { QUESTION_IN } from "./motion";
import { Button, C, IconButton, LinkButton, ProgressBar, s, T } from "./ui";

/**
 * Pick a pair of languages: your own (default English), then the one to learn (default German).
 * Used for a new account (`initialNative` unset) and for adding a course later.
 */
export function CoursePicker({ initialNative, onDone, onCancel }: { initialNative?: string | null; onDone?: () => void; onCancel?: () => void }) {
  const firstTime = !initialNative;
  const [step, setStep] = useState<"native" | "learn">(firstTime ? "native" : "learn");
  const [native, setNative] = useState(initialNative ?? DEFAULT_NATIVE);
  const [learn, setLearn] = useState(native === DEFAULT_LEARN ? DEFAULT_NATIVE : DEFAULT_LEARN);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const create = useMutation(api.courses.create);
  const insets = useSafeAreaInsets();

  async function start() {
    setBusy(true);
    setError(null);
    try {
      await create({ learn, native });
      onDone?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't create the course. Check your connection and try again.");
      setBusy(false);
    }
  }

  return (
    <View style={[s.page, { paddingBottom: insets.bottom + 12 }]}>
      <Beach height={firstTime || onCancel ? 200 : 170}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingRight: 70 }}>
          {onCancel ? <IconButton name="close" label="Cancel" onPress={onCancel} size={40} bg={C.surface} tint={C.ink} /> : null}
          {firstTime && (
            <View style={{ flex: 1 }}>
              <ProgressBar value={step === "native" ? 0.5 : 1} color={C.sea} />
            </View>
          )}
        </View>
        <Animated.Text key={step} entering={QUESTION_IN} style={[T.h1, { marginTop: 14, maxWidth: 300 }]}>
          {step === "native" ? "Which language do you speak?" : "What do you want to learn?"}
        </Animated.Text>
      </Beach>

      <Animated.View key={step} entering={QUESTION_IN} style={[s.body, { flex: 1, paddingTop: 16 }]}>
        {step === "learn" && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Text style={T.muted}>
              Translations in {lang(native).flag} {lang(native).name}
            </Text>
            <LinkButton title="Change" onPress={() => setStep("native")} />
          </View>
        )}
        {step === "native" ? (
          <LanguagePicker
            value={native}
            onChange={(code) => {
              setNative(code);
              if (code === learn) setLearn(code === DEFAULT_LEARN ? DEFAULT_NATIVE : DEFAULT_LEARN);
            }}
          />
        ) : (
          <LanguagePicker value={learn} onChange={setLearn} exclude={native} />
        )}
      </Animated.View>

      <View style={[s.body, { paddingTop: 8 }]}>
        {error && <Text style={[T.body, { color: C.coral }]}>{error}</Text>}
        {step === "native" ? (
          <Button title="Continue" onPress={() => setStep("learn")} />
        ) : (
          <Button title={`Start learning ${lang(learn).name}`} onPress={start} loading={busy} />
        )}
      </View>
    </View>
  );
}
