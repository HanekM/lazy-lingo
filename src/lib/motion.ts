// Motion tokens (Emil Kowalski's Expo rules): strong ease-out for UI, nothing over ~300ms except celebration,
// layout-animation builders at module scope, and Reduce Motion respected (layout animations follow the system setting).
import { cubicBezier, Easing, FadeIn, FadeInDown, FadeInRight, FadeOut, FadeOutDown, FadeOutLeft, type CSSAnimationProperties } from "react-native-reanimated";

export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
export const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1); // on-screen movement
export const EASE_OUT_CSS = cubicBezier(0.23, 1, 0.32, 1); // same curve, for CSS transitions/animations

// A new question slides in from the right as the old one leaves to the left: you are moving forward.
export const QUESTION_IN = FadeInRight.duration(260).easing(EASE_OUT);
export const QUESTION_OUT = FadeOutLeft.duration(180).easing(EASE_OUT);

// Feedback banner rises from the bottom edge, where the answer buttons are; exits ~20% faster.
export const BANNER_IN = FadeInDown.springify(300).dampingRatio(0.8);
export const BANNER_OUT = FadeOutDown.duration(200).easing(EASE_OUT);

export const FADE_IN = FadeIn.duration(220).easing(EASE_OUT);
export const FADE_OUT = FadeOut.duration(160);

/** Staggered entrance for short, non-virtualized lists (answer options, onboarding cards). */
export const stagger = (i: number) => FadeInDown.duration(240).delay(i * 45).easing(EASE_OUT);

// CSS keyframes (Reanimated 4) for one-off reactions to an answer.
export const POP: CSSAnimationProperties = {
  animationName: { from: { transform: [{ scale: 1 }] }, "45%": { transform: [{ scale: 1.06 }] }, to: { transform: [{ scale: 1 }] } },
  animationDuration: "260ms",
  animationTimingFunction: EASE_OUT_CSS,
};

export const SHAKE: CSSAnimationProperties = {
  animationName: {
    from: { transform: [{ translateX: 0 }] },
    "20%": { transform: [{ translateX: -9 }] },
    "40%": { transform: [{ translateX: 8 }] },
    "60%": { transform: [{ translateX: -6 }] },
    "80%": { transform: [{ translateX: 4 }] },
    to: { transform: [{ translateX: 0 }] },
  },
  animationDuration: "320ms",
  animationTimingFunction: "ease-in-out",
};

/** CSS keyframe styles are dropped under Reduce Motion (the state change is still shown by colour). */
export const unlessReduced = <S,>(reduced: boolean, style: S) => (reduced ? undefined : style);
