import { useEffect, useState } from "react";
import { FIRESTORE_BASE, getAuthHeaders, firestoreToJS, toFirestoreValue, type FsValue } from "./profile";

// Data shapes: /home/peter/work-files/2026-12-03-coaching-forms/SPEC.md (shared with the app
// and the coach tools — don't rename fields).

export type QuestionType = "short" | "long" | "number" | "days" | "list" | "sentence" | "choices";

export interface FormQuestion {
  id: string;
  type: QuestionType;
  label: string;
  help?: string;
  placeholder?: string;
  unit?: string;
  maxDays?: number;
  minItems?: number;
  maxItems?: number;
  parts?: string[];
  /** choices: the tick-box options (2-40, unique). */
  options?: string[];
  /** choices: show "Add your own" rows under the options. */
  allowOther?: boolean;
}

export interface FormHints {
  label?: string;
  intro?: string;
  items: { text: string; source?: string; url?: string }[];
}

export interface FormSection {
  id: string;
  title: string;
  intro?: string;
  questions: FormQuestion[];
  hints?: FormHints;
}

export interface CoachingForm {
  id: string;
  title: string;
  intro: string;
  estimatedMinutes?: number;
  sections: FormSection[];
  status: "open" | "archived";
  createdAt: string;
  updatedAt: string;
}

export type AnswerValue = string | number | string[];

export interface FormAnswers {
  formId: string;
  answers: Record<string, AnswerValue>;
  startedAt: string | null;
  updatedAt: string | null;
  updatedFrom: "app" | "web" | null;
  submittedAt: string | null;
}

export interface CoachingCall {
  id: string;
  date: string;
  title: string;
  summary: string;
}

export interface CoachingAction {
  id: string;
  callId: string;
  text: string;
  order: number;
}

export const WEEK_DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

/** choices: how many "Add your own" items a client can write (same as the app). */
export const MAX_OWN_CHOICES = 10;

/** choices: draft/answer → ticked options (option order) + own rows (raw, blanks kept). */
export function splitChoices(q: FormQuestion, value: string[]): { ticked: string[]; own: string[] } {
  const options = q.options ?? [];
  const picked = new Set(value.map((v) => v.trim()));
  return { ticked: options.filter((o) => picked.has(o)), own: value.filter((v) => !options.includes(v.trim())) };
}

/** choices: ticked options (any order) + own rows → the draft value. */
export function joinChoices(q: FormQuestion, ticked: string[], own: string[]): string[] {
  const on = new Set(ticked);
  return [...(q.options ?? []).filter((o) => on.has(o)), ...own];
}

/** choices: the saved answer = ticked options, then own items trimmed (blanks/dupes dropped, max 10). */
export function choicesAnswer(q: FormQuestion, value: string[]): string[] | undefined {
  const { ticked, own } = splitChoices(q, value);
  const seen = new Set(ticked);
  const mine: string[] = [];
  for (const raw of own) {
    const t = raw.trim();
    if (!t || seen.has(t)) continue;
    seen.add(t);
    mine.push(t);
  }
  const out = [...ticked, ...(q.allowOther ? mine.slice(0, MAX_OWN_CHOICES) : [])];
  return out.length ? out : undefined;
}

const userPath = (uid: string) => `${FIRESTORE_BASE}/users/${uid}`;

interface FsDoc {
  name: string;
  fields?: Record<string, FsValue>;
}

async function fsError(res: Response): Promise<Error> {
  const body = await res.json().catch(() => ({}));
  return new Error(`${res.status} ${body?.error?.status ?? ""} ${body?.error?.message ?? "Firestore error"}`.trim());
}

async function getDoc(path: string): Promise<FsDoc | null> {
  const res = await fetch(path, { headers: await getAuthHeaders() });
  if (res.status === 404) return null;
  if (!res.ok) throw await fsError(res);
  return res.json();
}

async function listDocs(path: string): Promise<FsDoc[]> {
  const out: FsDoc[] = [];
  let pageToken = "";
  do {
    const url = `${path}?pageSize=300${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ""}`;
    const res = await fetch(url, { headers: await getAuthHeaders() });
    if (!res.ok) throw await fsError(res);
    const body = await res.json();
    out.push(...((body.documents as FsDoc[]) ?? []));
    pageToken = body.nextPageToken ?? "";
  } while (pageToken);
  return out;
}

const docId = (d: FsDoc) => d.name.split("/").pop() ?? "";
const str = (v: unknown) => (typeof v === "string" ? v : "");

function toForm(id: string, d: Record<string, unknown>): CoachingForm {
  return {
    id,
    title: str(d.title),
    intro: str(d.intro),
    estimatedMinutes: typeof d.estimatedMinutes === "number" ? d.estimatedMinutes : undefined,
    sections: Array.isArray(d.sections) ? (d.sections as FormSection[]).map((s) => ({ ...s, questions: s.questions ?? [] })) : [],
    status: d.status === "archived" ? "archived" : "open",
    createdAt: str(d.createdAt),
    updatedAt: str(d.updatedAt),
  };
}

function toAnswers(formId: string, d: Record<string, unknown> | null): FormAnswers {
  return {
    formId,
    answers: (d?.answers as Record<string, AnswerValue>) ?? {},
    startedAt: str(d?.startedAt) || null,
    updatedAt: str(d?.updatedAt) || null,
    updatedFrom: d?.updatedFrom === "app" || d?.updatedFrom === "web" ? d.updatedFrom : null,
    submittedAt: str(d?.submittedAt) || null,
  };
}

/** Every form (archived included — callers filter) with its answers doc. */
export async function listForms(uid: string): Promise<{ form: CoachingForm; answers: FormAnswers }[]> {
  const [forms, answers] = await Promise.all([
    listDocs(`${userPath(uid)}/coachingForms`),
    listDocs(`${userPath(uid)}/coachingFormAnswers`),
  ]);
  const byId = new Map(answers.map((a) => [docId(a), firestoreToJS(a.fields ?? {})]));
  return forms
    .map((f) => toForm(docId(f), firestoreToJS(f.fields ?? {})))
    .map((form) => ({ form, answers: toAnswers(form.id, byId.get(form.id) ?? null) }))
    .sort((a, b) => b.form.createdAt.localeCompare(a.form.createdAt));
}

export async function getForm(uid: string, formId: string): Promise<{ form: CoachingForm | null; answers: FormAnswers }> {
  const [f, a] = await Promise.all([
    getDoc(`${userPath(uid)}/coachingForms/${formId}`),
    getDoc(`${userPath(uid)}/coachingFormAnswers/${formId}`),
  ]);
  return {
    form: f ? toForm(formId, firestoreToJS(f.fields ?? {})) : null,
    answers: toAnswers(formId, a ? firestoreToJS(a.fields ?? {}) : null),
  };
}

/** Is this user a coaching client (coaching/state isClient) or has any form? */
export async function hasCoaching(uid: string): Promise<boolean> {
  const state = await getDoc(`${userPath(uid)}/coaching/state`).catch(() => null);
  if (state && firestoreToJS(state.fields ?? {}).isClient === true) return true;
  const res = await fetch(`${userPath(uid)}/coachingForms?pageSize=1`, { headers: await getAuthHeaders() });
  if (!res.ok) return false;
  const body = await res.json();
  return Array.isArray(body.documents) && body.documents.length > 0;
}

const accessCache = new Map<string, Promise<boolean>>();

/** Cached per uid for the session so the header doesn't refetch on every page. */
export function useCoachingAccess(uid: string | undefined): boolean {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    if (!uid) return;
    let alive = true;
    if (!accessCache.has(uid)) accessCache.set(uid, hasCoaching(uid).catch(() => false));
    accessCache.get(uid)!.then((v) => alive && setOk(v));
    return () => {
      alive = false;
    };
  }, [uid]);
  return Boolean(uid) && ok;
}

/** Latest published call + open to-dos of published calls (same rules as the app's groupCoaching). */
export async function getCoachingSummary(uid: string): Promise<{ latestCall: CoachingCall | null; openActions: CoachingAction[] }> {
  // Rules only let the client read published calls, so the query MUST filter on status.
  const callsReq = fetch(`${userPath(uid)}:runQuery`, {
    method: "POST",
    headers: await getAuthHeaders(),
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: "coachingCalls" }],
        where: { fieldFilter: { field: { fieldPath: "status" }, op: "EQUAL", value: { stringValue: "published" } } },
      },
    }),
  });
  const [res, actionDocs] = await Promise.all([callsReq, listDocs(`${userPath(uid)}/coachingActions`)]);
  if (!res.ok) throw await fsError(res);
  const rows = (await res.json()) as { document?: FsDoc }[];
  const calls: CoachingCall[] = rows
    .flatMap((r) => (r.document ? [r.document] : []))
    .map((d) => {
      const o = firestoreToJS(d.fields ?? {});
      return { id: docId(d), date: str(o.date), title: str(o.title), summary: str(o.summary) };
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const rank = new Map(calls.map((c, i) => [c.id, i]));

  const openActions = actionDocs
    .map((d) => ({ id: docId(d), data: firestoreToJS(d.fields ?? {}) as Record<string, unknown> }))
    .filter(({ data }) => rank.has(str(data.callId)) && data.done !== true)
    .map(({ id, data }) => ({ id, callId: str(data.callId), text: str(data.text), order: typeof data.order === "number" ? data.order : 0 }))
    .sort((a, b) => (rank.get(a.callId) ?? 0) - (rank.get(b.callId) ?? 0) || a.order - b.order);

  return { latestCall: calls[0] ?? null, openActions };
}

// ---------- answers: value rules + saving ----------

/** True when a saved answer counts as answered (spec: "non-empty answer"). */
export function isAnswered(v: AnswerValue | undefined): boolean {
  if (v === undefined || v === null) return false;
  if (typeof v === "number") return Number.isFinite(v);
  if (typeof v === "string") return v.trim() !== "";
  return v.some((x) => typeof x === "string" && x.trim() !== "");
}

export function sectionState(section: FormSection, answers: Record<string, AnswerValue>): "done" | "started" | "empty" {
  const n = section.questions.filter((q) => isAnswered(answers[q.id])).length;
  if (section.questions.length > 0 && n === section.questions.length) return "done";
  return n > 0 ? "started" : "empty";
}

export interface SaveMeta {
  /** Whether the answers doc already has startedAt (only set it when missing). */
  hasStartedAt: boolean;
}

/**
 * Save ONE answer with a field-level PATCH (spec "Saving rule"): never rewrites the
 * answers map, so the phone and laptop editing different questions don't clobber.
 * value undefined → the field is deleted (in the mask, absent from the body).
 */
export async function saveAnswer(uid: string, formId: string, qid: string, value: AnswerValue | undefined, meta: SaveMeta): Promise<string> {
  const now = new Date().toISOString();
  const fields: Record<string, FsValue> = {
    formId: toFirestoreValue(formId),
    updatedAt: toFirestoreValue(now),
    updatedFrom: toFirestoreValue("web"),
  };
  if (value !== undefined) fields.answers = { mapValue: { fields: { [qid]: toFirestoreValue(value) } } };
  const mask = [`answers.${qid}`, "updatedAt", "updatedFrom", "formId"];
  if (!meta.hasStartedAt) {
    fields.startedAt = toFirestoreValue(now);
    mask.push("startedAt");
  }
  await patch(uid, formId, fields, mask);
  return now;
}

export async function submitForm(uid: string, formId: string, meta: SaveMeta): Promise<string> {
  const now = new Date().toISOString();
  const fields: Record<string, FsValue> = {
    formId: toFirestoreValue(formId),
    updatedAt: toFirestoreValue(now),
    updatedFrom: toFirestoreValue("web"),
    submittedAt: toFirestoreValue(now),
  };
  const mask = ["formId", "updatedAt", "updatedFrom", "submittedAt"];
  if (!meta.hasStartedAt) {
    fields.startedAt = toFirestoreValue(now);
    mask.push("startedAt");
  }
  await patch(uid, formId, fields, mask);
  return now;
}

async function patch(uid: string, formId: string, fields: Record<string, FsValue>, mask: string[]): Promise<void> {
  const qs = mask.map((m) => `updateMask.fieldPaths=${encodeURIComponent(m)}`).join("&");
  const res = await fetch(`${userPath(uid)}/coachingFormAnswers/${formId}?${qs}`, {
    method: "PATCH",
    headers: await getAuthHeaders(),
    body: JSON.stringify({ fields }),
    keepalive: true, // lets a beforeunload flush finish
  });
  if (!res.ok) throw await fsError(res);
}

/** "2026-12-04T05:16:29Z" → "4 Dec" (local time). */
export function shortDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** "2026-11-24" → "24 Nov 2026" (no Date parsing: no timezone drift). */
export function callDate(date: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return date;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${Number(m[3])} ${months[Number(m[2]) - 1]} ${m[1]}`;
}
