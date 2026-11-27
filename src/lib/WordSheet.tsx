import Ionicons from "@expo/vector-icons/Ionicons";
import { useAction, useMutation } from "convex/react";
import { useState } from "react";
import { ActivityIndicator, Alert, Modal, ScrollView, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@convex/_generated/api";
import type { Doc } from "@convex/_generated/dataModel";
import { isLearned, MAX_LEVEL } from "@convex/lib/progress";
import type { Course } from "./course";
import { FADE_IN } from "./motion";
import { PicturePicker, type Picture } from "./PicturePicker";
import { speak } from "./speak";
import { Button, C, F, IconButton, LevelPips, LinkButton, s, T } from "./ui";

export type Word = Doc<"words"> & { audioUrl: string | null };

const DAY = 24 * 60 * 60 * 1000;
function nextReview(dueAt: number) {
  const days = Math.ceil((dueAt - Date.now()) / DAY);
  return days <= 0 ? "Due now" : days === 1 ? "Next review tomorrow" : `Next review in ${days} days`;
}

/** Everything about one word: picture (new / choose / remove), audio, progress, reset and delete. */
export function WordSheet({ word, course, onClose }: { word: Word | null; course: Course; onClose: () => void }) {
  return (
    <Modal visible={!!word} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {word && <Sheet key={word._id} word={word} course={course} onClose={onClose} />}
    </Modal>
  );
}

function Sheet({ word, course, onClose }: { word: Word; course: Course; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const search = useAction(api.images.search);
  const setImage = useMutation(api.words.setImage);
  const remove = useMutation(api.words.remove);
  const reset = useMutation(api.words.markNotLearned);
  const [tried, setTried] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [picked, setPicked] = useState<Picture | null>(null);
  const query = course.learn === "en" ? word.term : word.translation;
  const learned = isLearned(word.level);

  // "New picture": the next search result we haven't shown yet.
  async function regenerate() {
    setBusy(true);
    setNote(null);
    try {
      const seen = new Set([...tried, word.imageUrl ?? ""]);
      const results = await search({ query });
      const next = results.find((r) => !seen.has(r.url));
      if (!next) {
        setNote(`No more pictures for “${query}”. Use “Choose picture” to search another word.`);
        return;
      }
      setTried((t) => [...t, ...(word.imageUrl ? [word.imageUrl] : []), next.url]);
      await setImage({ id: word._id, imageUrl: next.url, imageCredit: next.credit });
    } catch {
      setNote("Couldn't load a picture. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function usePicked() {
    if (!picked) return;
    await setImage({ id: word._id, imageUrl: picked.url, imageCredit: picked.credit });
    setChoosing(false);
    setPicked(null);
  }

  function confirmDelete() {
    Alert.alert(`Delete “${word.term}”?`, "Its progress is deleted too.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          onClose();
          await remove({ id: word._id });
        },
      },
    ]);
  }

  return (
    <ScrollView style={s.page} contentContainerStyle={[s.body, { paddingTop: 14, paddingBottom: insets.bottom + 28, gap: 16 }]} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: "row", justifyContent: "flex-end" }}>
        <IconButton name="close" label="Close" size={40} bg={C.line} tint={C.ink} onPress={onClose} />
      </View>

      {/* Picture */}
      <View style={{ borderRadius: 24, overflow: "hidden", backgroundColor: C.seaTint, aspectRatio: 4 / 3 }}>
        {word.imageUrl ? (
          <Animated.Image key={word.imageUrl} entering={FADE_IN} source={{ uri: word.imageUrl }} style={{ width: "100%", height: "100%" }} accessibilityLabel={`Picture for ${word.term}`} />
        ) : (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 8 }}>
            <Ionicons name="image-outline" size={40} color={C.sea} />
            <Text style={T.muted}>No picture yet</Text>
          </View>
        )}
        {busy && (
          <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.25)" }}>
            <ActivityIndicator color="#fff" size="large" />
          </View>
        )}
      </View>
      {word.imageCredit && <Text style={[T.small, { marginTop: -8 }]}>Photo: {word.imageCredit}</Text>}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Button title="New picture" icon="refresh" tone="sea" onPress={regenerate} loading={busy} style={{ flex: 1 }} />
        <Button title="Choose" icon="search" tone="white" onPress={() => setChoosing((c) => !c)} style={{ flex: 1 }} />
      </View>
      {note && <Text style={[T.body, { color: C.coral }]}>{note}</Text>}
      {choosing && (
        <Animated.View entering={FADE_IN} style={[s.card, { borderColor: C.line, backgroundColor: C.surface, gap: 12 }]}>
          <PicturePicker initialQuery={query} value={picked} onChange={setPicked} />
          <Button title="Use this picture" onPress={usePicked} disabled={!picked} />
          {word.imageUrl && (
            <LinkButton
              title="Remove picture"
              color={C.coral}
              onPress={async () => {
                await setImage({ id: word._id });
                setChoosing(false);
              }}
            />
          )}
        </Animated.View>
      )}

      {/* Word */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={T.wordBig}>
            {word.article ? <Text style={{ color: C.inkSoft, fontFamily: F.uiBold }}>{word.article} </Text> : null}
            {word.term}
          </Text>
          <Text style={[T.body, { fontSize: 18, color: C.inkSoft }]}>{word.translation}</Text>
          {word.ipa && <Text style={T.small}>{word.ipa}</Text>}
        </View>
        <IconButton name="volume-high" label={`Pronounce ${word.term}`} size={60} onPress={() => speak(word, course.learn)} />
      </View>

      {/* Progress */}
      <View style={[s.card, { borderColor: learned ? C.sun : C.line, backgroundColor: learned ? C.sunTint : C.surface, gap: 10 }]}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={T.bodyBold}>{learned ? "Learned" : word.level === 0 ? "New word" : "Learning"}</Text>
          <LevelPips level={word.level} max={MAX_LEVEL} learned={learned} />
        </View>
        <Text style={T.muted}>
          Level {word.level} of {MAX_LEVEL} · {nextReview(word.dueAt)}
        </Text>
        {learned && <Button title="Mark as not learned" icon="refresh-circle" tone="white" onPress={() => reset({ id: word._id })} />}
      </View>

      <LinkButton title="Delete word" color={C.coral} onPress={confirmDelete} />
    </ScrollView>
  );
}
