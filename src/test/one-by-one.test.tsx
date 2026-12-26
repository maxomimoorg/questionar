import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { StoreProvider, useStore } from "@/lib/store";
import { EMPTY_STATE, type AppState } from "@/lib/types";
import { DEFAULT_QUESTIONS, isReciprocal } from "@/lib/questions";
import { activeQuestions, remapCriticalValue, unansweredQuestions } from "@/lib/one-by-one";
import { OneByOneDialog } from "@/components/OneByOneDialog";

let saved: AppState;
vi.mock("@/lib/db", () => ({ loadState: vi.fn(async () => saved), saveState: vi.fn(async () => {}), clearState: vi.fn(async () => {}) }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ children, to, onClick }: { children: ReactNode; to: string; onClick: () => void }) => <a href={to} onClick={onClick}>{children}</a> }));
const simple = DEFAULT_QUESTIONS.find(q => q.category === "A")!;
const paired = DEFAULT_QUESTIONS.find(q => q.category === "D" && isReciprocal(q))!;
let api: ReturnType<typeof useStore>;
function Harness() { api = useStore(); return api.ready ? <OneByOneDialog section="main" onClose={() => {}} /> : null; }
function open() { render(<StoreProvider><Harness /></StoreProvider>); }
beforeEach(() => {
  saved = { ...EMPTY_STATE, answers: Object.fromEntries(DEFAULT_QUESTIONS.filter(q => ![simple.id, paired.id].includes(q.id)).map(q => [q.id, { value: 50, answered: false, hidden: true }])) };
});
afterEach(cleanup);
describe("one by one", () => {
  it.each([
    ["NO!", 5, 0], ["No?", 30, 25], ["Boh", 50, 50], ["Sì?", 70, 75], ["SÌ!", 95, 100],
  ] as const)("saves %s with unchanged normal and critical values", async (label, normal, critical) => {
    open(); const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: label }));
    expect(api.state.answers[simple.id]?.value).toBe(normal);
    fireEvent.click(within(dialog).getByRole("button", { name: "Critica" }));
    fireEvent.click(within(dialog).getByRole("button", { name: label }));
    expect(api.state.answers[simple.id]?.value).toBe(critical);
  });
  it.each([[5,0],[30,25],[50,50],[70,75],[95,100]])("maps %i to %i when critical and back", (normal, critical) => { expect(remapCriticalValue(normal,true)).toBe(critical); expect(remapCriticalValue(critical,false)).toBe(normal); });
  it("does not remap arbitrary slider values", () => expect(remapCriticalValue(63,true)).toBe(63));
  it("excludes hidden categories and partially answered reciprocal questions remain unfinished", () => {
    const state = { ...saved, hiddenCategories: ["A"], answers: { ...saved.answers, [paired.id]: { value: 70, answered: true, giveValue: 70 } } };
    const active = activeQuestions(DEFAULT_QUESTIONS,state,"main");
    expect(active.map(q => q.id)).toEqual([paired.id]);
    expect(unansweredQuestions(active,state)).toHaveLength(1);
  });
  it("saves presets, comments and critical remapping with visible slider", async () => {
    open(); const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("button", { name: "Indietro" })).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText("Commento (facoltativo)"), { target: { value: "Per me conta" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "NO!" }));
    expect(api.state.answers[simple.id]?.value).toBe(5);
    fireEvent.click(within(dialog).getByRole("button", { name: "Critica" }));
    expect(api.state.answers[simple.id]?.value).toBe(0);
    expect(api.state.answers[simple.id]?.comment).toBe("Per me conta");
    expect(within(dialog).getByRole("slider")).toHaveAttribute("aria-valuenow","0");
    fireEvent.click(within(dialog).getByRole("button", { name: "Critica" }));
    expect(api.state.answers[simple.id]?.value).toBe(5);
  });
  it("navigates forward/back and requires both Fare/Ricevere before completion", async () => {
    open(); const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "SÌ!" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Avanti" }));
    expect(within(dialog).getByRole("heading", { name: paired.text })).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Indietro" }));
    expect(within(dialog).getByRole("heading", { name: simple.text })).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Avanti" }));
    const choices = within(dialog).getAllByRole("button", { name: "Sì?" });
    fireEvent.click(choices[0]!);
    expect(api.state.answers[paired.id]?.giveValue).toBe(70);
    expect(within(dialog).queryByText(/Hai risposto a tutte/)).toBeNull();
    fireEvent.click(choices[1]!);
    expect(api.state.answers[paired.id]?.receiveValue).toBe(70);
    expect(within(dialog).getByText(/Hai risposto a tutte/)).toBeTruthy();
    expect(within(dialog).getByText(/Anche l’altro questionario è completo/)).toBeTruthy();
  });
  it("offers the other questionnaire when it is incomplete", async () => {
    saved.answers[simple.id] = { value: 50, answered: true };
    saved.answers[paired.id] = { value: 50, answered: true };
    const erotic = DEFAULT_QUESTIONS.find(q => q.category === "XA")!;
    delete saved.answers[erotic.id];
    open(); const link = await screen.findByRole("link", { name: "Vai al questionario Erotismo" });
    expect(link).toHaveAttribute("href", "/erotismo");
  });
  it("hiding the current question advances without changing other answers", async () => {
    open(); const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Nascondi" }));
    expect(api.state.answers[simple.id]?.hidden).toBe(true);
    expect(within(dialog).getByRole("heading", { name: paired.text })).toBeTruthy();
  });
});
