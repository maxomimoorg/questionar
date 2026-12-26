import * as Dialog from "@radix-ui/react-dialog";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Eye, Shuffle, X, Zap } from "lucide-react";
import { useState } from "react";
import { AnswerSlider } from "./AnswerSlider";
import { Button } from "./ui/button";
import { useStore } from "@/lib/store";
import { isReciprocal, type ProtectedSection } from "@/lib/questions";
import { giveOf, receiveOf, reciprocalValue } from "@/lib/types";
import { activeQuestions, unansweredQuestions, nextUnanswered, NORMAL_CHOICES, CRITICAL_CHOICES, remapCriticalValue } from "@/lib/one-by-one";

const LABELS = ["NO!", "No?", "Boh", "Sì?", "SÌ!"];
export function OneByOneDialog({ section, onClose }: { section: ProtectedSection; onClose: () => void }) {
  const { state, questions, setAnswer } = useStore();
  const active = activeQuestions(questions, state, section);
  const remaining = unansweredQuestions(active, state);
  const [history, setHistory] = useState<string[]>(() => remaining[0] ? [remaining[0].id] : []);
  const [position, setPosition] = useState(0);
  const current = active.find(q => q.id === history[position]) ?? remaining[0];
  const answer = current ? state.answers[current.id] ?? { value: 50, answered: false } : { value: 50, answered: false };
  const reciprocal = current ? isReciprocal(current) : false;
  const give = answer.answered ? giveOf(answer) : undefined;
  const receive = answer.answered ? receiveOf(answer) : undefined;
  const other = section === "main" ? "erotic" : "main";
  const otherRemaining = unansweredQuestions(activeQuestions(questions, state, other), state);
  const go = (id: string | undefined) => {
    if (!id || id === current?.id) return;
    const updated = [...history.slice(0, position + 1), id];
    setHistory(updated); setPosition(updated.length - 1);
  };
  const save = (value: number, side?: "give" | "receive") => {
    if (!current) return;
    if (!side) { setAnswer(current.id, { value, answered: true }); return; }
    const g = side === "give" ? value : give;
    const r = side === "receive" ? value : receive;
    setAnswer(current.id, { ...(g !== undefined ? { giveValue: g } : {}), ...(r !== undefined ? { receiveValue: r } : {}), value: reciprocalValue(g, r), answered: true });
  };
  const toggleCritical = () => {
    if (!current) return;
    const critical = !answer.critical;
    const g = give === undefined ? undefined : remapCriticalValue(give, critical);
    const r = receive === undefined ? undefined : remapCriticalValue(receive, critical);
    setAnswer(current.id, { critical, value: reciprocal ? reciprocalValue(g, r) : remapCriticalValue(answer.value, critical), ...(reciprocal && g !== undefined ? { giveValue: g } : {}), ...(reciprocal && r !== undefined ? { receiveValue: r } : {}) });
  };
  const choices = (value: number | undefined, side?: "give" | "receive") => (
    <div className="space-y-3">
      {side && <p className="text-[14px] font-bold text-brand">{side === "give" ? "Fare" : "Ricevere"}</p>}
      <AnswerSlider {...(side ? { label: side === "give" ? "Fare" : "Ricevere" } : {})} value={value ?? 50} answered={answer.answered && value !== undefined} onCommit={v => save(v, side)} />
      <div className="grid grid-cols-5 gap-1 sm:gap-2">
        {LABELS.map((label, i) => {
          const choice = (answer.critical ? CRITICAL_CHOICES : NORMAL_CHOICES)[i] ?? 50;
          return <Button key={label} variant={answer.answered && value === choice ? "default" : "secondary"} aria-pressed={answer.answered && value === choice} onClick={() => save(choice, side)} className="h-9 w-full min-w-0 rounded-full px-1 text-[12px] whitespace-nowrap sm:px-3 sm:text-[14px]">{label}</Button>;
        })}
      </div>
    </div>
  );
  const previousPosition = history.slice(0, position).reduce((last, id, i) => active.some(q => q.id === id) ? i : last, -1);
  return <Dialog.Root open onOpenChange={open => !open && onClose()}>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-overlay" />
      <Dialog.Content aria-describedby="one-by-one-help" className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl bg-surface p-5 text-foreground shadow-xl outline-none">
        <div className="flex items-center gap-2">
          <Dialog.Title className="flex-1 text-[16px] font-bold text-brand">1 alla volta · {section === "main" ? "Generale" : "Erotismo"}</Dialog.Title>
          <Dialog.Close aria-label="Chiudi" className="grid size-8 shrink-0 place-items-center rounded-full bg-background"><X size={16} /></Dialog.Close>
        </div>
        <Dialog.Description id="one-by-one-help" className="mt-2 text-[12px] text-muted-foreground">Un passo alla volta, con i tuoi tempi. Le risposte si salvano sul dispositivo.</Dialog.Description>
        {remaining.length === 0 || !current ? <div className="mt-6 space-y-4 text-center">
          <p className="text-lg font-bold">Hai risposto a tutte le domande attive di questo questionario. Grazie!</p>
          {otherRemaining.length > 0 ? <><p className="text-[14px] text-muted-foreground">Se ti va, puoi continuare con le domande ancora senza risposta nell’altro questionario.</p><Link to={section === "main" ? "/erotismo" : "/"} onClick={onClose} className="inline-flex rounded-full bg-primary px-4 py-2 font-semibold text-primary-foreground shadow-action-glow">{section === "main" ? "Vai al questionario Erotismo" : "Vai al questionario generale"}</Link></> : <p className="text-[14px] text-muted-foreground">Anche l’altro questionario è completo: puoi prenderti una pausa.</p>}
        </div> : <div key={current.id} className="mt-5 space-y-5">
          <p className="text-[12px] text-muted-foreground">{active.length - remaining.length} di {active.length} completate{current.custom ? " · Personalizzata" : ""}</p>
          <h2 className="text-[22px] font-bold leading-snug text-foreground">{current.text}</h2>
          <label className="block text-[12px] text-muted-foreground">Commento (facoltativo)
            <textarea value={answer.comment ?? ""} maxLength={150} rows={2} onChange={e => setAnswer(current.id, { comment: e.target.value })} onBlur={e => setAnswer(current.id, { comment: e.target.value.trim() })} className="mt-1 w-full rounded-xl bg-background px-3 py-2 text-[14px] text-foreground ring-1 ring-input focus:ring-accent" />
          </label>
          {reciprocal ? <div className="space-y-5">{choices(give, "give")}{choices(receive, "receive")}</div> : choices(answer.value)}
          <div className="flex justify-between gap-2">
            <Button variant="secondary" className="rounded-full" onClick={() => { setAnswer(current.id, { hidden: true }); go(remaining.find(q => q.id !== current.id)?.id); }}><Eye size={16} />Nascondi</Button>
            <Button variant={answer.critical ? "default" : "secondary"} className="rounded-full" aria-pressed={Boolean(answer.critical)} onClick={toggleCritical}><Zap size={16} />Critica</Button>
          </div>
          <nav aria-label="Navigazione domande" className="flex justify-between border-t border-input pt-4">
            <Button variant="secondary" size="icon" aria-label="Indietro" disabled={previousPosition < 0} onClick={() => setPosition(previousPosition)} className="rounded-full"><ArrowLeft size={20} /></Button>
            <Button variant="secondary" size="icon" aria-label="Casuale" disabled={!remaining.some(q => q.id !== current.id)} onClick={() => { const options = remaining.filter(q => q.id !== current.id); go(options[Math.floor(Math.random() * options.length)]?.id); }} className="rounded-full"><Shuffle size={20} /></Button>
            <Button size="icon" aria-label="Avanti" disabled={remaining.length === 0} onClick={() => go(nextUnanswered(active, remaining, current.id)?.id)} className="rounded-full"><ArrowRight size={20} /></Button>
          </nav>
        </div>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
