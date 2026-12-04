import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ClipboardList, CheckCircle2, MessageCircle, ListTodo } from "lucide-react";
import Header from "../components/Header";
import { useAuth } from "../lib/auth-context";
import {
  listForms, getCoachingSummary, sectionState, shortDate, callDate,
  type CoachingForm, type FormAnswers, type CoachingCall, type CoachingAction,
} from "../lib/coaching";

type FormRow = { form: CoachingForm; answers: FormAnswers };

export default function CoachingPage() {
  const { user } = useAuth();
  const [forms, setForms] = useState<FormRow[] | null>(null);
  const [call, setCall] = useState<CoachingCall | null>(null);
  const [actions, setActions] = useState<CoachingAction[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    listForms(user.uid)
      .then((rows) => setForms(rows.filter((r) => r.form.status !== "archived")))
      .catch((e) => {
        console.error("Failed to load forms:", e);
        setError("We couldn't load your worksheets. Check your connection and refresh.");
        setForms([]);
      });
    getCoachingSummary(user.uid)
      .then((s) => {
        setCall(s.latestCall);
        setActions(s.openActions);
      })
      .catch((e) => console.error("Failed to load coaching calls:", e));
  }, [user]);

  const toFill = forms?.filter((r) => !r.answers.submittedAt) ?? [];
  const submitted = forms?.filter((r) => r.answers.submittedAt) ?? [];

  return (
    <div className="min-h-screen">
      <Header />
      <main className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        <h1 className="text-2xl font-semibold">Coaching</h1>

        {forms === null && (
          <div className="flex justify-center py-10">
            <div className="w-8 h-8 border-3 border-accent border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {error && <div className="bg-error/15 text-error rounded-2xl p-4 border border-error/20 text-sm">{error}</div>}

        {toFill.map(({ form, answers }) => {
          const started = form.sections.filter((s) => sectionState(s, answers.answers) !== "empty").length;
          const total = form.sections.length;
          return (
            <div key={form.id} className="bg-surface rounded-2xl p-6 border border-accent/60">
              <p className="text-xs uppercase tracking-wide text-accent flex items-center gap-1.5">
                <ClipboardList size={14} /> To fill in · from Peter
              </p>
              <h2 className="text-lg font-semibold mt-1">{form.title}</h2>
              {form.intro && <p className="text-sm text-text-secondary mt-2 whitespace-pre-line">{form.intro}</p>}
              <p className="text-xs text-text-muted mt-2">
                {total} section{total === 1 ? "" : "s"}
                {form.estimatedMinutes ? `, about ${form.estimatedMinutes} minutes` : ""}
              </p>
              <div className="h-1.5 rounded-full bg-white/10 mt-4 overflow-hidden">
                <div className="h-full bg-[#9FD6B0] rounded-full" style={{ width: `${total ? (started / total) * 100 : 0}%` }} />
              </div>
              <p className="text-xs text-text-muted mt-2">
                {started} of {total} sections started{answers.updatedAt ? " · saved" : ""}
              </p>
              <Link
                to={`/coaching/forms/${form.id}`}
                className="mt-4 block text-center w-full sm:w-auto sm:inline-block px-8 py-3 rounded-xl bg-accent text-primary-deep font-semibold hover:bg-accent-light transition"
              >
                {started > 0 ? "Continue" : "Start"}
              </Link>
            </div>
          );
        })}

        {submitted.map(({ form, answers }) => (
          <Link
            key={form.id}
            to={`/coaching/forms/${form.id}`}
            className="block bg-surface hover:bg-surface-hover transition rounded-2xl p-5 border border-white/10"
          >
            <p className="text-xs uppercase tracking-wide text-[#9FD6B0] flex items-center gap-1.5">
              <CheckCircle2 size={14} /> Sent to Peter · {shortDate(answers.submittedAt)}
            </p>
            <h2 className="text-base font-semibold mt-1">{form.title}</h2>
            <p className="text-xs text-text-muted mt-1">View or edit your answers</p>
          </Link>
        ))}

        {call && (
          <section className="bg-surface rounded-2xl p-6 border border-white/10">
            <p className="text-xs uppercase tracking-wide text-text-muted flex items-center gap-1.5">
              <MessageCircle size={14} /> Latest call · {callDate(call.date)}
            </p>
            <h2 className="text-lg font-semibold mt-1">{call.title}</h2>
            {call.summary && <p className="text-sm text-text-secondary mt-2 whitespace-pre-line">{call.summary}</p>}
          </section>
        )}

        {actions.length > 0 && (
          <section className="bg-surface rounded-2xl p-6 border border-white/10">
            <p className="text-xs uppercase tracking-wide text-text-muted flex items-center gap-1.5">
              <ListTodo size={14} /> Your to-dos
            </p>
            <ul className="mt-3 space-y-2">
              {actions.map((a) => (
                <li key={a.id} className="flex gap-2 text-sm text-text-secondary">
                  <span className="mt-1 w-3.5 h-3.5 shrink-0 rounded border border-white/40" />
                  <span>{a.text}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-text-muted mt-3">Tick these off in the UpSpiral app.</p>
          </section>
        )}

        {forms !== null && forms.length === 0 && !call && !error && (
          <p className="text-text-muted text-sm">Nothing here yet. When Peter sends you a worksheet, it shows up here.</p>
        )}
      </main>
    </div>
  );
}
