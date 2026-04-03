import { auth } from "./firebase";
import type { UserProfile } from "../types/UserProfile";

const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/upspiral-76481/databases/(default)/documents`;

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new Error("Not authenticated");
  const token = await user.getIdToken();
  return { "Authorization": `Bearer ${token}`, "Content-Type": "application/json" };
}

function firestoreToJS(fields: Record<string, any>): Record<string, any> {
  const result: Record<string, any> = {};
  for (const [key, val] of Object.entries(fields)) {
    if ("stringValue" in val) result[key] = val.stringValue;
    else if ("integerValue" in val) result[key] = Number(val.integerValue);
    else if ("doubleValue" in val) result[key] = val.doubleValue;
    else if ("booleanValue" in val) result[key] = val.booleanValue;
    else if ("nullValue" in val) result[key] = null;
    else if ("arrayValue" in val) {
      result[key] = (val.arrayValue.values || []).map((v: any) => {
        if ("stringValue" in v) return v.stringValue;
        if ("mapValue" in v) return firestoreToJS(v.mapValue.fields || {});
        return v;
      });
    } else if ("mapValue" in val) {
      result[key] = firestoreToJS(val.mapValue.fields || {});
    }
  }
  return result;
}

function jsToFirestore(obj: Record<string, any>): Record<string, any> {
  const fields: Record<string, any> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val === null || val === undefined) fields[key] = { nullValue: null };
    else if (typeof val === "string") fields[key] = { stringValue: val };
    else if (typeof val === "number") fields[key] = Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
    else if (typeof val === "boolean") fields[key] = { booleanValue: val };
    else if (Array.isArray(val)) {
      fields[key] = {
        arrayValue: {
          values: val.map((v) => {
            if (typeof v === "string") return { stringValue: v };
            if (typeof v === "object" && v !== null) return { mapValue: { fields: jsToFirestore(v) } };
            return { stringValue: String(v) };
          }),
        },
      };
    } else if (typeof val === "object") {
      fields[key] = { mapValue: { fields: jsToFirestore(val) } };
    }
  }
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
