import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import type { UserProfile } from "../types/UserProfile";

export async function getProfile(uid: string): Promise<UserProfile | null> {
  // Add timeout — Firestore SDK can hang silently on connection issues
  const timeout = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error("Firestore request timed out after 10s")), 10000)
  );

  const fetchProfile = async () => {
    const snap = await getDoc(doc(db, "users", uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return (data.profile as UserProfile) ?? data as UserProfile;
  };

  return Promise.race([fetchProfile(), timeout]);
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
