import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Check, ChevronDown, ChevronUp, ArrowLeft, Lightbulb } from "lucide-react";
import Header from "../components/Header";
import { useAuth } from "../lib/auth-context";
import {
  getForm, saveAnswer, submitForm, sectionState, shortDate, WEEK_DAYS,
  choicesAnswer, splitChoices, MAX_OWN_CHOICES,
  type AnswerValue, type ChoicesDraft, type CoachingForm, type FormQuestion, type FormHints,
} from "../lib/coaching";

/**
 * What the inputs hold while typing: numbers as text, lists with their empty rows, choices as
 * { ticked, own } (flattened only when saving, so an own row never turns into a tick mid-typing).
 */
type Draft = string | string[] | ChoicesDraft;

const asChoices = (d: Draft | undefined): ChoicesDraft =>
  d && typeof d === "object" && !Array.isArray(d) ? d : { ticked: [], own: [] };
type SaveStatus = "idle" | "saving" | "saved" | "error";

const DEBOUNCE_MS = 800;
const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];

function initDraft(q: FormQuestion, saved: AnswerValue | undefined): Draft {
  const arr = Array.isArray(saved) ? saved.filter((x): x is string => typeof x === "string") : [];
  switch (q.type) {
    case "number":
      return typeof saved === "number" ? String(saved) : "";
    case "days":
      return arr.filter((d) => (WEEK_DAYS as readonly string[]).includes(d));
    case "list": {
      const rows = [...arr];
      while (rows.length < (q.minItems ?? 3)) rows.push("");
      return rows;
    }
    case "choices":
      return splitChoices(q, arr);
    case "sentence": {
      const blanks = Math.max(1, (q.parts?.length ?? 2) - 1);
      return Array.from({ length: blanks }, (_, i) => arr[i] ?? "");
    }
    default:
      return typeof saved === "string" ? saved : "";
  }
}

/** Draft → the spec's saved value. undefined = no answer (the field is deleted). */
function toAnswer(q: FormQuestion, d: Draft | undefined): AnswerValue | undefined {
  if (d === undefined) return undefined;
  switch (q.type) {
    case "number": {
      // Same parse as the app: "70,5" and "70." both count.
      const n = parseFloat(String(d).trim().replace(",", "."));
      return Number.isFinite(n) ? n : undefined;
    }
    case "days": {
      const set = new Set(d as string[]);
      const days = WEEK_DAYS.filter((x) => set.has(x));
      return days.length ? [...days] : undefined;
    }
    case "list": {
      const rows = (d as string[]).map((x) => x.trim()).filter(Boolean);
      return rows.length ? rows : undefined;
    }
    case "choices":
      return choicesAnswer(q, Array.isArray(d) ? splitChoices(q, d) : asChoices(d));
    case "sentence": {
      const blanks = (d as string[]).map((x) => x.trim());
      return blanks.some(Boolean) ? blanks : undefined;
    }
    default:
      return String(d).trim() || undefined;
  }
}

export default function CoachingFormPage() {
  const { formId = "" } = useParams();
  const { user } = useAuth();
  const uid = user?.uid ?? "";

  const [form, setForm] = useState<CoachingForm | null>(null);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [idx, setIdx] = useState(0);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [fromPhone, setFromPhone] = useState(false);
  const [submittedAt, setSubmittedAt] = useState<string | null>(null);
  const [showThanks, setShowThanks] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const draftsRef = useRef<Record<string, Draft>>({});
  const questionsRef = useRef<Map<string, FormQuestion>>(new Map());
  const dirty = useRef<Set<string>>(new Set());
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const queue = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef(0);
  const hasStartedAt = useRef(false);

  // ---- load ----
  useEffect(() => {
    if (!uid || !formId) return;
    let cancelled = false; // a stale load must never overwrite what the user already typed
    getForm(uid, formId)
      .then(({ form: f, answers }) => {
        if (cancelled) return;
        if (!f || f.status === "archived") {
          setLoadState("missing");
          return;
        }
        const qs = new Map<string, FormQuestion>();
        const d: Record<string, Draft> = {};
        for (const s of f.sections)
          for (const q of s.questions) {
            qs.set(q.id, q);
            d[q.id] = initDraft(q, answers.answers[q.id]);
          }
        questionsRef.current = qs;
        draftsRef.current = d;
        hasStartedAt.current = Boolean(answers.startedAt);
        setDrafts(d);
        setForm(f);
        setSubmittedAt(answers.submittedAt);
        setFromPhone(answers.updatedFrom === "app");
        if (answers.updatedAt) setStatus("saved");
        // Open where they stopped: the first section that isn't fully answered.
        const saved = answers.answers;
        const firstOpen = f.sections.findIndex((s) => sectionState(s, saved) !== "done");
        setIdx(firstOpen >= 0 ? firstOpen : answers.submittedAt ? 0 : Math.max(0, f.sections.length - 1));
        setLoadState("ready");
      })
      .catch((e) => {
        if (cancelled) return;
        console.error("Failed to load form:", e);
        setLoadState("error");
      });
    return () => {
      cancelled = true;
    };
  }, [uid, formId]);

  // ---- saving: one question per PATCH, debounced, flushed on blur / section change / leave ----
  const flush = useCallback(
    (qid: string) => {
      const t = timers.current.get(qid);
      if (t) clearTimeout(t);
      timers.current.delete(qid);
      if (!dirty.current.has(qid) || !uid) return;
      dirty.current.delete(qid);
      const q = questionsRef.current.get(qid);
      if (!q) return;
      pending.current += 1;
      setStatus("saving");
      queue.current = queue.current.then(async () => {
        // Read the value at send time so a queued save always carries the newest text.
        const value = toAnswer(q, draftsRef.current[qid]);
        try {
          await saveAnswer(uid, formId, qid, value, { hasStartedAt: hasStartedAt.current });
          hasStartedAt.current = true;
          pending.current -= 1;
          if (pending.current === 0) setStatus(dirty.current.size ? "saving" : "saved");
        } catch (e) {
          console.error("Save failed:", e);
          pending.current -= 1;
          setStatus("error");
          if (!dirty.current.has(qid)) {
            dirty.current.add(qid);
            timers.current.set(qid, setTimeout(() => flush(qid), 5000));
          }
        }
      });
    },
    [uid, formId],
  );

  const flushAll = useCallback(() => {
    for (const qid of [...dirty.current]) flush(qid);
    return queue.current;
  }, [flush]);

  const update = useCallback(
    (qid: string, value: Draft, immediate = false) => {
      draftsRef.current = { ...draftsRef.current, [qid]: value };
      setDrafts(draftsRef.current);
      dirty.current.add(qid);
      setStatus("saving");
      const t = timers.current.get(qid);
      if (t) clearTimeout(t);
      if (immediate) flush(qid);
      else timers.current.set(qid, setTimeout(() => flush(qid), DEBOUNCE_MS));
    },
    [flush],
  );

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirty.current.size === 0 && pending.current === 0) return;
      flushAll();
      e.preventDefault();
    };
    const onHidden = () => {
      if (document.visibilityState === "hidden") flushAll();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("visibilitychange", onHidden);
      flushAll(); // leaving the screen inside the app
    };
  }, [flushAll]);

  // ---- derived ----
  const answers = useMemo(() => {
    const out: Record<string, AnswerValue> = {};
    for (const s of form?.sections ?? [])
      for (const q of s.questions) {
        const v = toAnswer(q, drafts[q.id]);
        if (v !== undefined) out[q.id] = v;
      }
    return out;
  }, [form, drafts]);

  const goTo = (i: number) => {
    flushAll();
    setShowThanks(false);
    setIdx(i);
    window.scrollTo({ top: 0 });
  };

  const onSubmit = async () => {
    if (!form) return;
    setSubmitting(true);
    try {
      await flushAll();
      // A failed save stays dirty (and retries); never mark it sent without it.
      if (dirty.current.size > 0) {
        setStatus("error");
        return;
      }
      const at = await submitForm(uid, formId, { hasStartedAt: hasStartedAt.current });
      hasStartedAt.current = true;
      setSubmittedAt((prev) => prev ?? at);
      setShowThanks(true);
      setStatus("saved");
      window.scrollTo({ top: 0 });
    } catch (e) {
      console.error("Submit failed:", e);
      setStatus("error");
    } finally {
      setSubmitting(false);
    }
  };

  // ---- render ----
  if (loadState !== "ready" || !form) {
    return (
      <div className="min-h-screen">
        <Header />
        <div className="max-w-2xl mx-auto px-4 py-12 text-center">
          {loadState === "loading" && (
            <div className="w-8 h-8 mx-auto border-3 border-accent border-t-transparent rounded-full animate-spin" />
          )}
          {loadState === "missing" && <p className="text-text-muted">This worksheet isn't available any more.</p>}
          {loadState === "error" && <p className="text-error">We couldn't load this worksheet. Check your connection and refresh.</p>}
          {loadState !== "loading" && (
            <Link to="/coaching" className="inline-block mt-4 text-accent underline">Back to Coaching</Link>
          )}
        </div>
      </div>
    );
  }

  const section = form.sections[idx];
  const last = idx === form.sections.length - 1;

  return (
    <div className="min-h-screen">
      <Header />
      <div className="max-w-5xl mx-auto px-4 py-6 md:py-8 md:grid md:grid-cols-[15rem_1fr] md:gap-8">
        {/* Sidebar: sections */}
        <aside className="mb-5 md:mb-0">
          <Link to="/coaching" className="text-xs text-text-muted hover:text-white inline-flex items-center gap-1">
            <ArrowLeft size={12} /> Coaching
          </Link>
          <p className="text-xs uppercase tracking-wide text-text-muted mt-3 mb-2">{form.title}</p>
          <nav className="flex md:flex-col gap-1 overflow-x-auto pb-1 md:pb-0">
            {form.sections.map((s, i) => {
              const done = sectionState(s, answers) === "done";
              return (
                <button
                  key={s.id}
                  onClick={() => goTo(i)}
                  className={`shrink-0 text-left text-sm px-3 py-2 rounded-lg transition cursor-pointer flex items-start gap-1.5 ${
                    i === idx && !showThanks ? "bg-white/15 text-white" : "text-text-secondary hover:bg-white/5"
                  }`}
                >
                  <span className="w-3.5 shrink-0 pt-0.5">{done && <Check size={14} className="text-[#9FD6B0]" />}</span>
                  <span>{i + 1}. {s.title}</span>
                </button>
              );
            })}
          </nav>
          <SaveIndicator status={status} fromPhone={fromPhone} />
        </aside>

        {/* Main */}
        <main className="bg-surface rounded-2xl p-5 md:p-8 border border-white/10 min-w-0">
          {showThanks ? (
            <div className="text-center py-10">
              <div className="w-14 h-14 mx-auto rounded-full bg-[#9FD6B0] text-primary-deep flex items-center justify-center">
                <Check size={28} />
              </div>
              <h1 className="text-xl font-semibold mt-4">Thank you, it's sent to Peter</h1>
              <p className="text-sm text-text-secondary mt-2">
                He'll read it before your next call. You can still change any answer, it saves as you type.
              </p>
              <div className="flex flex-wrap justify-center gap-3 mt-6">
                <button onClick={() => goTo(0)} className="px-6 py-3 rounded-xl bg-white/10 hover:bg-white/15 transition cursor-pointer">
                  Edit answers
                </button>
                <Link to="/coaching" className="px-6 py-3 rounded-xl bg-accent text-primary-deep font-semibold hover:bg-accent-light transition">
                  Back to Coaching
                </Link>
              </div>
            </div>
          ) : (
            <>
              {idx === 0 && form.intro && (
                <p className="text-sm text-text-secondary whitespace-pre-line mb-6 pb-6 border-b border-white/10">{form.intro}</p>
              )}
              <p className="text-xs text-text-muted">Section {idx + 1} of {form.sections.length}</p>
              <h1 className="text-xl font-semibold mt-1">{section.title}</h1>
              {section.intro && <p className="text-sm text-text-secondary mt-1 whitespace-pre-line">{section.intro}</p>}

              <div className="space-y-6 mt-6">
                {section.questions.map((q) => (
                  <QuestionField
                    key={q.id}
                    q={q}
                    value={drafts[q.id]}
                    onChange={(v, immediate) => update(q.id, v, immediate)}
                    onBlur={() => flush(q.id)}
                  />
                ))}
              </div>

              {section.hints && section.hints.items?.length > 0 && <Hints key={section.id} hints={section.hints} />}

              <div className="flex flex-wrap justify-end gap-3 mt-8">
                {idx > 0 && (
                  <button onClick={() => goTo(idx - 1)} className="px-6 py-3 rounded-xl bg-white/10 hover:bg-white/15 transition cursor-pointer">
                    Back
                  </button>
                )}
                {!last && (
                  <button
                    onClick={() => goTo(idx + 1)}
                    className="px-6 py-3 rounded-xl bg-accent text-primary-deep font-semibold hover:bg-accent-light transition cursor-pointer"
                  >
                    Next: {form.sections[idx + 1].title}
                  </button>
                )}
                {last && (
                  <button
                    onClick={onSubmit}
                    disabled={submitting}
                    className="px-6 py-3 rounded-xl bg-accent text-primary-deep font-semibold hover:bg-accent-light transition cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? "Sending..." : submittedAt ? "Send again to Peter" : "Submit to Peter"}
                  </button>
                )}
              </div>
              {last && submittedAt && (
                <p className="text-xs text-[#9FD6B0] text-right mt-2">✓ Sent to Peter · {shortDate(submittedAt)}. Changes save automatically.</p>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

function SaveIndicator({ status, fromPhone }: { status: SaveStatus; fromPhone: boolean }) {
  if (status === "idle") return null;
  const text =
    status === "saving" ? "Saving..." : status === "error" ? "Couldn't save, retrying..." : `✓ Saved${fromPhone ? " · picked up from your phone" : ""}`;
  const color = status === "error" ? "text-error" : status === "saved" ? "text-[#9FD6B0]" : "text-text-muted";
  return <p data-testid="save-status" className={`text-xs mt-4 px-3 ${color}`}>{text}</p>;
}

const inputClass =
  "w-full px-4 py-2.5 rounded-xl border border-white/15 bg-white/10 text-white placeholder:text-text-disabled focus:outline-none focus:ring-2 focus:ring-accent/50";

function QuestionField({
  q, value, onChange, onBlur,
}: {
  q: FormQuestion;
  value: Draft | undefined;
  onChange: (v: Draft, immediate?: boolean) => void;
  onBlur: () => void;
}) {
  const label = (
    <>
      <label className="block text-sm font-semibold">{q.label}</label>
      {q.help && <p className="text-xs text-text-muted mt-0.5">{q.help}</p>}
    </>
  );
  const str = typeof value === "string" ? value : "";
  const arr = Array.isArray(value) ? value : [];

  switch (q.type) {
    case "short":
      return (
        <div data-qid={q.id}>
          {label}
          <input className={`${inputClass} mt-2`} value={str} placeholder={q.placeholder} onChange={(e) => onChange(e.target.value)} onBlur={onBlur} />
        </div>
      );
    case "long":
      return (
        <div data-qid={q.id}>
          {label}
          <textarea
            className={`${inputClass} mt-2 min-h-32 resize-y`}
            value={str}
            placeholder={q.placeholder}
            onChange={(e) => onChange(e.target.value)}
            onBlur={onBlur}
          />
        </div>
      );
    case "number":
      return (
        <div data-qid={q.id}>
          {label}
          <div className="flex gap-2 mt-2 max-w-xs">
            <input
              type="text"
              inputMode="decimal"
              className={inputClass}
              value={str}
              placeholder={q.placeholder}
              onChange={(e) => onChange(e.target.value.replace(/[^0-9.,-]/g, ""))}
              onBlur={onBlur}
            />
            {q.unit && <span className="shrink-0 px-3 flex items-center rounded-xl bg-white/10 text-sm text-text-secondary">{q.unit}</span>}
          </div>
        </div>
      );
    case "days": {
      const toggle = (d: string) => {
        if (arr.includes(d)) return onChange(arr.filter((x) => x !== d), true);
        if (q.maxDays && arr.length >= q.maxDays) {
          if (q.maxDays === 1) onChange([d], true);
          return;
        }
        onChange([...arr, d], true);
      };
      return (
        <div data-qid={q.id}>
          {label}
          <div className="flex flex-wrap gap-2 mt-2">
            {WEEK_DAYS.map((d, i) => {
              const on = arr.includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  aria-label={d}
                  aria-pressed={on}
                  onClick={() => toggle(d)}
                  className={`w-10 h-10 rounded-full text-sm font-semibold transition cursor-pointer ${
                    on ? "bg-[#9FD6B0] text-primary-deep" : "bg-white/10 text-text-secondary hover:bg-white/15"
                  }`}
                >
                  {DAY_LETTERS[i]}
                </button>
              );
            })}
          </div>
          {q.maxDays && <p className="text-xs text-text-muted mt-1">Pick up to {q.maxDays}.</p>}
        </div>
      );
    }
    case "list": {
      const max = q.maxItems ?? 5;
      return (
        <div data-qid={q.id}>
          {label}
          <div className="space-y-2 mt-2">
            {arr.map((row, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="w-5 text-right text-sm text-text-muted">{i + 1}.</span>
                <input
                  className={inputClass}
                  value={row}
                  placeholder={i === 0 ? q.placeholder : undefined}
                  onChange={(e) => onChange(arr.map((x, j) => (j === i ? e.target.value : x)))}
                  onBlur={onBlur}
                />
              </div>
            ))}
          </div>
          {arr.length < max && (
            <button type="button" onClick={() => onChange([...arr, ""])} className="text-sm text-accent mt-2 ml-7 hover:underline cursor-pointer">
              + add another (up to {max})
            </button>
          )}
        </div>
      );
    }
    case "sentence": {
      const parts = q.parts?.length ? q.parts : ["", ""];
      return (
        <div data-qid={q.id}>
          {label}
          <p className="mt-2 leading-[2.6rem] text-text-secondary">
            {parts.map((p, i) => (
              <span key={i}>
                <span>{p}</span>
                {i < parts.length - 1 && (
                  <input
                    className="mx-1 px-3 py-1.5 rounded-lg border border-white/15 bg-white/10 text-white min-w-40 w-56 max-w-full focus:outline-none focus:ring-2 focus:ring-accent/50"
                    value={arr[i] ?? ""}
                    aria-label={`${q.label} blank ${i + 1}`}
                    onChange={(e) => {
                      const next = Array.from({ length: parts.length - 1 }, (_, j) => arr[j] ?? "");
                      next[i] = e.target.value;
                      onChange(next);
                    }}
                    onBlur={onBlur}
                  />
                )}
              </span>
            ))}
          </p>
        </div>
      );
    }
    case "choices": {
      const { ticked, own } = asChoices(value);
      // Always one empty row to type into, up to MAX_OWN_CHOICES own items.
      const ownRows =
        own.length < MAX_OWN_CHOICES && (own.length === 0 || own[own.length - 1].trim() !== "") ? [...own, ""] : own;
      return (
        <div data-qid={q.id}>
          {label}
          <div className="space-y-2 mt-2">
            {(q.options ?? []).map((o) => {
              const on = ticked.includes(o);
              return (
                <button
                  key={o}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  onClick={() =>
                    onChange({ ticked: (q.options ?? []).filter((x) => (x === o ? !on : ticked.includes(x))), own }, true)
                  }
                  className="w-full flex items-center gap-3 text-left px-4 py-2.5 rounded-xl border border-white/15 bg-white/10 hover:bg-white/15 transition cursor-pointer"
                >
                  <span
                    className={`w-5 h-5 shrink-0 rounded-md border-2 flex items-center justify-center ${
                      on ? "bg-[#9FD6B0] border-[#9FD6B0] text-primary-deep" : "border-white/60"
                    }`}
                  >
                    {on && <Check size={14} strokeWidth={3} />}
                  </span>
                  <span className="text-sm text-white">{o}</span>
                </button>
              );
            })}
          </div>
          {q.allowOther && (
            <div className="mt-4">
              <p className="text-sm font-semibold text-text-secondary">Add your own</p>
              <div className="space-y-2 mt-2">
                {ownRows.map((row, i) => (
                  <input
                    key={i}
                    className={inputClass}
                    value={row}
                    aria-label={`${q.label}, your own ${i + 1}`}
                    placeholder={i === ownRows.length - 1 ? "Something else..." : undefined}
                    onChange={(e) => onChange({ ticked, own: ownRows.map((x, j) => (j === i ? e.target.value : x)) })}
                    onBlur={onBlur}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      );
    }
    default:
      return null;
  }
}

function Hints({ hints }: { hints: FormHints }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-8 border-t border-white/10 pt-5">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-2 text-sm px-4 py-2 rounded-full bg-white/10 hover:bg-white/15 transition cursor-pointer"
      >
        <Lightbulb size={14} className="text-accent" />
        {hints.label || "Need ideas? Try your own first"}
        {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>
      {open && (
        <div className="mt-3 space-y-2">
          {hints.intro && <p className="text-sm text-text-secondary">{hints.intro}</p>}
          <ul className="space-y-2">
            {hints.items.map((h, i) => (
              <li key={i} className="text-sm bg-white/5 rounded-lg px-3 py-2">
                {h.text}
                {h.source && (
                  <span className="block text-xs mt-0.5">
                    {h.url ? (
                      <a href={h.url} target="_blank" rel="noreferrer" className="text-accent hover:underline">{h.source}</a>
                    ) : (
                      <span className="text-text-muted">{h.source}</span>
                    )}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

