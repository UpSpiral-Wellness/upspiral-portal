import { doc, getDoc, setDoc } from "firebase/firestore/lite";
import { db } from "./firebase";
import type { UserProfile } from "../types/UserProfile";

export async function getProfile(uid: string): Promise<UserProfile | null> {
  const snap = await getDoc(doc(db, "users", uid));
  if (!snap.exists()) return null;
  const data = snap.data();
  return (data.profile as UserProfile) ?? data as UserProfile;
}

export async function saveProfile(uid: string, profile: UserProfile): Promise<void> {
  const ref = doc(db, "users", uid);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    await setDoc(ref, { profile: { ...profile, lastUpdated: new Date().toISOString() } }, { merge: true });
  } else {
    await setDoc(ref, { profile: { ...profile, lastUpdated: new Date().toISOString() } });
  }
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
