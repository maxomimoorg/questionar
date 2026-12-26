import { isReciprocal, sectionOfCategory, type ProtectedSection, type Question } from "./questions";
import type { AppState } from "./types";
import { isCategoryHidden, isComplete, isIndividuallyHidden } from "./visibility";

export const NORMAL_CHOICES = [5, 30, 50, 70, 95] as const;
export const CRITICAL_CHOICES = [0, 25, 50, 75, 100] as const;
export function remapCriticalValue(value: number, critical: boolean): number {
  const from: readonly number[] = critical ? NORMAL_CHOICES : CRITICAL_CHOICES;
  const to: readonly number[] = critical ? CRITICAL_CHOICES : NORMAL_CHOICES;
  const i = from.indexOf(value);
  return i < 0 ? value : (to[i] ?? value);
}
export function activeQuestions(questions: Question[], state: AppState, section: ProtectedSection): Question[] {
  return questions.filter(q => sectionOfCategory(q.category) === section && !isCategoryHidden(state, q.category) && !isIndividuallyHidden(state, q.id));
}
export function unansweredQuestions(questions: Question[], state: AppState): Question[] {
  return questions.filter(q => !isComplete(q, state.answers[q.id], isReciprocal(q)));
}
/** Canonical forward order, wrapping to earlier unanswered items when needed. */
export function nextUnanswered(active: Question[], remaining: Question[], current: string): Question | undefined {
  const index = active.findIndex(q => q.id === current);
  return remaining.find(q => active.indexOf(q) > index) ?? remaining.find(q => q.id !== current) ?? remaining[0];
}
