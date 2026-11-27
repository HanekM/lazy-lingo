import Ionicons from "@expo/vector-icons/Ionicons";
import { useMutation } from "convex/react";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";
import { api } from "@convex/_generated/api";
import { lang } from "@convex/lib/languages";
import { Beach } from "@/lib/Beach";
import { CourseChip, useCourses, type Course } from "@/lib/course";
import { EASE_OUT } from "@/lib/motion";
import { PicturePicker, type Picture } from "@/lib/PicturePicker";
import { Button, C, Card, F, Field, s, Segments, T } from "@/lib/ui";

type Gender = "m" | "f" | "n" | "";
const TOAST_IN = FadeInDown.duration(280).easing(EASE_OUT);
const TOAST_OUT = FadeOutDown.duration(220).easing(EASE_OUT);

export default function Add() {
  const course = useCourses()?.active;
  return course ? <AddWord key={course._id} course={course} /> : null;
}

function AddWord({ course }: { course: Course }) {
  const learn = lang(course.learn);
  const native = lang(course.native);
  const [term, setTerm] = useState("");
  const [translation, setTranslation] = useState("");
  const [article, setArticle] = useState("");
  const [gender, setGender] = useState<Gender>("");
  const [picture, setPicture] = useState<Picture | null>(null);
  const [pickerKey, setPickerKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ text: string; ok: boolean; n: number } | null>(null);
  const add = useMutation(api.words.add);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  async function save() {
    setBusy(true);
    try {
      const res = await add({
        courseId: course._id,
        word: { term, translation, article: article.trim() || undefined, gender: gender || undefined, imageUrl: picture?.url, imageCredit: picture?.credit },
      });
      const n = (toast?.n ?? 0) + 1;
      if (res.added.length) {
        setToast({ text: `Added “${res.added[0]}”. Pronunciation is on its way.`, ok: true, n });
        setTerm(""); setTranslation(""); setArticle(""); setGender(""); setPicture(null); setPickerKey((k) => k + 1);
      } else {
        setToast({ text: `“${term.trim()}” is already in this course.`, ok: false, n });
      }
    } catch (e) {
      setToast({ text: e instanceof Error ? e.message : "Couldn't save. Check your connection and try again.", ok: false, n: (toast?.n ?? 0) + 1 });
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={s.page}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 40 }}>
        <Beach height={150}>
          <CourseChip course={course} />
          <Text style={[T.hero, { marginTop: 6 }]}>Add a word</Text>
        </Beach>
        <View style={[s.body, { marginTop: 16, gap: 14 }]}>

        <Card style={{ gap: 10 }}>
          <Text style={T.label}>
            {learn.flag} {learn.name}
          </Text>
          <Field value={term} onChangeText={setTerm} accessibilityLabel={`${learn.name} word`} placeholder={learn.articles ? "Word, without the article" : "Word"} autoCapitalize="none" autoCorrect={false} />
          <Text style={T.label}>
            {native.flag} {native.name}
          </Text>
          <Field value={translation} onChangeText={setTranslation} accessibilityLabel={`Translation in ${native.name}`} placeholder="Translation" autoCapitalize="none" />
          {learn.articles && (
            <View style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={T.label}>Article</Text>
                <Field value={article} onChangeText={setArticle} accessibilityLabel="Article" placeholder={learn.articles} autoCapitalize="none" />
              </View>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={T.label}>Gender</Text>
                <Segments<Gender> options={[{ value: "", label: "–" }, { value: "m", label: "m" }, { value: "f", label: "f" }, { value: "n", label: "n" }]} value={gender} onChange={setGender} />
              </View>
            </View>
          )}
        </Card>

        <Card style={{ gap: 10 }}>
          <Text style={T.label}>Picture (optional)</Text>
          <PicturePicker key={pickerKey} initialQuery={course.learn === "en" ? term : translation} value={picture} onChange={setPicture} />
        </Card>

        <Button title="Save word" icon="checkmark" onPress={save} loading={busy} disabled={!term.trim() || !translation.trim()} />
        </View>
      </ScrollView>

      {toast && (
        <Animated.View
          key={toast.n}
          entering={TOAST_IN}
          exiting={TOAST_OUT}
          accessibilityLiveRegion="polite"
          style={{ position: "absolute", left: 16, right: 16, bottom: 16, flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: 16, backgroundColor: toast.ok ? C.leaf : C.coral }}
        >
          <Ionicons name={toast.ok ? "checkmark-circle" : "alert-circle"} size={22} color="#fff" />
          <Text style={{ flex: 1, fontFamily: F.uiBold, fontSize: 15, color: "#fff" }}>{toast.text}</Text>
        </Animated.View>
      )}
    </KeyboardAvoidingView>
  );
}
