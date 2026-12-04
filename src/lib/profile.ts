import { auth } from "./firebase";
import type { UserProfile } from "../types/UserProfile";

export const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/upspiral-76481/databases/(default)/documents`;

export async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new Error("Not authenticated");
  const token = await user.getIdToken();
  return { "Authorization": `Bearer ${token}`, "Content-Type": "application/json" };
}

/** A Firestore REST value (the union is wide; only the fields we decode are listed). */
export interface FsValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  nullValue?: null;
  timestampValue?: string;
  arrayValue?: { values?: FsValue[] };
  mapValue?: { fields?: Record<string, FsValue> };
}

/** One Firestore REST value → plain JS (recursive, so arrays of numbers/booleans/maps decode correctly). */
function fromFirestoreValue(v: FsValue): unknown {
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("nullValue" in v) return null;
  if ("timestampValue" in v) return v.timestampValue;
  if ("arrayValue" in v) return (v.arrayValue?.values || []).map(fromFirestoreValue);
  if ("mapValue" in v) return firestoreToJS(v.mapValue?.fields || {});
  return undefined;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- callers cast to their own doc types
export function firestoreToJS(fields: Record<string, FsValue>): Record<string, any> {
  const result: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(fields)) {
    const decoded = fromFirestoreValue(val);
    if (decoded !== undefined) result[key] = decoded;
  }
  return result;
}

/** One plain JS value → Firestore REST value (recursive). */
export function toFirestoreValue(val: unknown): FsValue {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === "string") return { stringValue: val };
  if (typeof val === "number") return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  if (typeof val === "boolean") return { booleanValue: val };
  if (Array.isArray(val)) return { arrayValue: { values: val.map(toFirestoreValue) } };
  if (typeof val === "object") return { mapValue: { fields: jsToFirestore(val as Record<string, unknown>) } };
  return { stringValue: String(val) };
}

export function jsToFirestore(obj: object): Record<string, FsValue> {
  const fields: Record<string, FsValue> = {};
  for (const [key, val] of Object.entries(obj)) fields[key] = toFirestoreValue(val);
  return fields;
}

export async function getProfile(uid: string): Promise<UserProfile | null> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${FIRESTORE_BASE}/users/${uid}`, { headers });

  if (res.status === 404) return null;
  if (!res.ok) {
    const err = await res.json();
    throw { code: err.error?.status?.toLowerCase() || "unknown", message: err.error?.message || "Firestore error" };
  }

  const data = await res.json();
  const doc = firestoreToJS(data.fields || {});
  return (doc.profile as UserProfile) ?? doc as UserProfile;
}

export async function saveProfile(uid: string, profile: UserProfile): Promise<void> {
  const headers = await getAuthHeaders();
  const profileData = { ...profile, lastUpdated: new Date().toISOString() };

  await fetch(`${FIRESTORE_BASE}/users/${uid}?updateMask.fieldPaths=profile`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ fields: { profile: { mapValue: { fields: jsToFirestore(profileData) } } } }),
  });
}

export const PERSONAL_TRAITS = [
  "Creative", "Kind", "Confident", "Resilient", "Optimistic", "Hardworking",
  "Intelligent", "Funny", "Loyal", "Independent", "Generous", "Adventurous",
  "Ambitious", "Caring", "Charismatic", "Compassionate", "Determined",
  "Empathetic", "Friendly", "Honest", "Humble", "Joyful", "Patient", "Passionate",
];

export const DAILY_FEELINGS = [
  "Happy", "Content", "Stressed", "Tired", "Anxious",
];

export const BIGGEST_CHALLENGES = [
  "Sleep", "Anxiety", "Focus", "Confidence", "Habits", "Relationships",
];
