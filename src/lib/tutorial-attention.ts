import { useEffect, useState } from "react";

type TutorialContext = "onboarding" | "header";

export function useTutorialAttention(context: TutorialContext) {
  const key = `questionar_tutorial_opened_${context}`;
  const [needsAttention, setNeedsAttention] = useState(false);

  useEffect(() => {
    try {
      setNeedsAttention(window.localStorage.getItem(key) !== "1");
    } catch {
      setNeedsAttention(true);
    }
  }, [key]);

  const markOpened = () => {
    setNeedsAttention(false);
    try {
      window.localStorage.setItem(key, "1");
    } catch {
      // Still stop the animation for this visit when storage is unavailable.
    }
  };

  return { needsAttention, markOpened };
}