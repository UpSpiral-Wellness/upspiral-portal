import { getFunctions, httpsCallable } from "firebase/functions";
import type { UserProfile } from "../types/UserProfile";

export interface ProfileImportResult {
  parsedFields: Record<string, unknown>;
  mergedProfile: Record<string, unknown>;
  summary: string;
  changeCount: number;
}

export async function parseProfileImport(
  rawText: string,
  existingProfile: Record<string, unknown>,
): Promise<ProfileImportResult> {
  const functions = getFunctions();
  const callable = httpsCallable<
    { rawText: string; existingProfile: Record<string, unknown> },
    ProfileImportResult
  >(functions, "parseProfileImport");

  const result = await callable({ rawText, existingProfile });
  return result.data;
}

export function getExtractionPrompt(profile: UserProfile): string {
  const sections: string[] = [
    "I'd like you to help me extract my personal information in a structured way for my wellness app called UpSpiral.",
    "",
    "Please review our conversation history and extract any of the following that you know about me:",
    "",
    "- My name and how to pronounce it",
    "- My personal traits and qualities",
    "- How I've been feeling lately (daily feelings)",
    "- My biggest challenges",
    "- Something I'm proud of about myself",
    "- What I'm currently working on or improving",
    "- My goals (both short-term and long-term)",
    "- My affirmations or positive statements I repeat",
    "- My meditation preferences (duration, tone - calm/motivational/balanced)",
    "- Spirituality preferences (level 1-10, preferred terms like Universe/God/Spirit)",
    "- People or things I love and want to send good energy to",
    "- Any additional notes about my wellness journey",
    "",
    "Format your response as a natural summary - just write what you know about me in plain text.",
    "Don't make anything up - only include what we've actually discussed.",
  ];

  if (profile.name) {
    sections.push("", `For context, my name is ${profile.name}.`);
  }

  return sections.join("\n");
}
