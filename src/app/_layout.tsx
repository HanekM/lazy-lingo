import { ConvexAuthProvider, useAuthActions } from "@convex-dev/auth/react";
// Per-weight imports: the package index would bundle every weight (~4 MB).
import { Manrope_500Medium } from "@expo-google-fonts/manrope/500Medium";
import { Manrope_700Bold } from "@expo-google-fonts/manrope/700Bold";
import { Manrope_800ExtraBold } from "@expo-google-fonts/manrope/800ExtraBold";
import { AtkinsonHyperlegible_700Bold } from "@expo-google-fonts/atkinson-hyperlegible/700Bold";
import { Unbounded_700Bold } from "@expo-google-fonts/unbounded/700Bold";
import { Unbounded_800ExtraBold } from "@expo-google-fonts/unbounded/800ExtraBold";
import { ConvexReactClient, useConvexAuth } from "convex/react";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { api } from "@convex/_generated/api";
import { useCourses } from "@/lib/course";
import { CoursePicker } from "@/lib/Onboarding";
import SignIn from "@/lib/SignIn";
import { AppTheme } from "@/lib/themePref";
import { C } from "@/lib/theme";

const convex = new ConvexReactClient(process.env.EXPO_PUBLIC_CONVEX_URL!, { unsavedChangesWarning: false });

const secureStorage = {
  getItem: SecureStore.getItemAsync,
  setItem: SecureStore.setItemAsync,
  removeItem: SecureStore.deleteItemAsync,
};

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ Unbounded_700Bold, Unbounded_800ExtraBold, Manrope_500Medium, Manrope_700Bold, Manrope_800ExtraBold, AtkinsonHyperlegible_700Bold });
  if (fontError) console.warn("Fonts failed to load, using system fonts", fontError);
  // Never block the app on fonts: after 4 s, carry on with system fonts.
  const [fontTimeout, setFontTimeout] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setFontTimeout(true), 4000);
    return () => clearTimeout(t);
  }, []);
  return (
    <ConvexAuthProvider
      client={convex}
      storage={secureStorage}
      api={{ refreshSession: api.auth.refreshSession, signOut: api.auth.signOut, isAuthenticated: api.auth.isAuthenticated }}
    >
      <AppTheme>{fontsLoaded || fontError || fontTimeout ? <Gate /> : <Loading step="fonts" />}</AppTheme>
    </ConvexAuthProvider>
  );
}

const STEPS = { fonts: "Loading fonts", auth: "Connecting to the server", courses: "Loading your courses" };

// Spinner that explains itself if it takes long, so a stuck step is visible and escapable.
function Loading({ step }: { step: keyof typeof STEPS }) {
  const [slow, setSlow] = useState(false);
  const { signOut } = useAuthActions();
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(t);
  }, []);
  return (
    <View style={{ flex: 1, justifyContent: "center", alignItems: "center", gap: 16, padding: 24, backgroundColor: C.bg }}>
      <ActivityIndicator color={C.sea} />
      {slow && (
        <>
          <Text style={{ color: C.inkSoft, fontSize: 16, textAlign: "center" }}>{STEPS[step]}… this is taking longer than usual.</Text>
          <Pressable accessibilityRole="button" onPress={() => signOut()} hitSlop={10}>
            <Text style={{ color: C.seaEdge, fontSize: 16, textDecorationLine: "underline" }}>Sign out and start again</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

function Gate() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  if (isLoading) return <Loading step="auth" />;
  if (!isAuthenticated) return <SignIn />;
  return <SignedIn />;
}

function SignedIn() {
  const courses = useCourses();
  const reduced = useReducedMotion();
  if (!courses) return <Loading step="courses" />;
  if (!courses.active) return <CoursePicker initialNative={courses.nativeLang} />;
  return (
    // Native transitions only: a lesson is a self-contained task (slides up, full screen); the course list is a sheet.
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: reduced ? "fade" : "default" }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="session" options={{ presentation: "fullScreenModal", animation: reduced ? "fade" : "slide_from_bottom", gestureEnabled: false }} />
      <Stack.Screen name="courses" options={{ presentation: "modal", animation: reduced ? "fade" : "slide_from_bottom" }} />
    </Stack>
  );
}
