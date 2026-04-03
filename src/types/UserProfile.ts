export interface Goal {
  id: string;
  text: string;
  isActive: boolean;
  type?: "short-term" | "long-term";
}

export interface MeditationPreferences {
  length: number;
  tone: "calm" | "motivational" | "balanced";
  spiritualBoost?: boolean;
  spiritualTerm?: string;
  spiritualityLevel?: number;
}

export interface UserProfile {
  uid?: string;
  name?: string;
  namePronunciation?: string;
  email?: string;
  photoURL?: string;
  pronouns?: string;
  createdAt?: string;
  lastUpdated?: string;
  lastSynced?: string;
  personalTraits?: string[];
  traits?: string[];
  dailyFeelings?: string[];
  biggestChallenges?: string[];
  proudQuality?: string;
  workingOn?: string;
  goals?: Goal[];
  currentWork?: { id: string; text: string }[];
  affirmations?: string[];
  meditationPreferences?: MeditationPreferences;
  preferredMeditationDuration?: number;
  preferredMeditationTime?: string;
  lovedOnes?: string;
  additionalNotes?: string;
  notificationsEnabled?: boolean;
  meditationStreak?: number;
  totalMeditationMinutes?: number;
  lastMeditationDate?: string;
}
