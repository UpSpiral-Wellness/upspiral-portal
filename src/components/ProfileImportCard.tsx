import { useState } from "react";
import { Sparkles, Copy, ChevronDown, ChevronUp, Check, X, Loader2 } from "lucide-react";
import { parseProfileImport, getExtractionPrompt } from "../lib/profile-import";
import type { UserProfile, Goal } from "../types/UserProfile";

interface Props {
  profile: UserProfile;
  onProfileUpdated: (profile: UserProfile) => Promise<void>;
}

type State = "collapsed" | "expanded" | "loading" | "preview" | "success" | "error";

export default function ProfileImportCard({ profile, onProfileUpdated }: Props) {
  const [state, setState] = useState<State>("collapsed");
  const [rawText, setRawText] = useState("");
  const [result, setResult] = useState<{ mergedProfile: Record<string, unknown>; summary: string; changeCount: number } | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);

  const handleParse = async () => {
    if (!rawText.trim()) return;
    setState("loading");
    setError("");
    try {
      const res = await parseProfileImport(rawText, profile as Record<string, unknown>);
      setResult(res);
      setState("preview");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to parse. Try again.");
      setState("error");
    }
  };

  const handleApply = async () => {
    if (!result) return;
    setState("loading");
    try {
      await onProfileUpdated(result.mergedProfile as unknown as UserProfile);
      setState("success");
      setRawText("");
      setTimeout(() => setState("collapsed"), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save.");
      setState("error");
    }
  };

  const handleCopyPrompt = async () => {
    const prompt = getExtractionPrompt(profile);
    await navigator.clipboard.writeText(prompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (state === "collapsed") {
    return (
      <button
        onClick={() => setState("expanded")}
        className="w-full bg-white rounded-2xl p-5 shadow-sm flex items-center justify-between hover:bg-cream-light/50 transition cursor-pointer"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
            <Sparkles size={20} className="text-primary" />
          </div>
          <div className="text-left">
            <p className="text-sm font-semibold text-dark">Import from AI</p>
            <p className="text-xs text-dark-lighter">Paste info from ChatGPT, Gemini, etc.</p>
          </div>
        </div>
        <ChevronDown size={18} className="text-dark-lighter" />
      </button>
    );
  }

  if (state === "success") {
    return (
      <div className="bg-white rounded-2xl p-6 shadow-sm text-center">
        <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
          <Check size={24} className="text-green-600" />
        </div>
        <p className="text-sm font-semibold text-dark">Profile updated!</p>
        <p className="text-xs text-dark-lighter mt-1">{result?.changeCount} changes applied</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl p-6 shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles size={18} className="text-primary" />
          <h3 className="text-sm font-semibold text-dark">Import from AI</h3>
        </div>
        <button onClick={() => { setState("collapsed"); setError(""); }} className="text-dark-lighter hover:text-dark cursor-pointer">
          <ChevronUp size={18} />
        </button>
      </div>

      {/* AI extraction prompt */}
      <div>
        <button
          onClick={() => setShowPrompt(!showPrompt)}
          className="text-xs text-primary font-medium hover:underline cursor-pointer"
        >
          {showPrompt ? "Hide" : "Step 1:"} Copy a prompt to ask your AI about you
        </button>
        {showPrompt && (
          <div className="mt-2 bg-cream-light rounded-xl p-4 relative">
            <pre className="text-xs text-dark whitespace-pre-wrap font-sans leading-relaxed max-h-40 overflow-y-auto">
              {getExtractionPrompt(profile)}
            </pre>
            <button
              onClick={handleCopyPrompt}
              className="mt-2 flex items-center gap-1.5 text-xs font-medium text-primary hover:underline cursor-pointer"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? "Copied!" : "Copy prompt"}
            </button>
          </div>
        )}
      </div>

      {/* Text input */}
      {state !== "preview" && (
        <>
          <div>
            <label className="block text-xs text-dark-lighter mb-1">
              {showPrompt ? "Step 2:" : ""} Paste the AI's response (or any text about yourself)
            </label>
            <textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Paste anything here — goals, journal entries, AI conversations, notes about yourself..."
              rows={5}
              className="w-full px-4 py-3 rounded-xl border border-cream-dark bg-cream-light/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
            />
          </div>

          {error && (
            <div className="bg-red-50 text-red-700 text-sm rounded-lg p-3 flex items-center gap-2">
              <X size={16} />
              {error}
            </div>
          )}

          <button
            onClick={handleParse}
            disabled={!rawText.trim() || state === "loading"}
            className="w-full py-3 rounded-xl bg-primary text-white font-medium hover:bg-primary-dark transition disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
          >
            {state === "loading" ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <Sparkles size={16} />
                Analyze & Preview
              </>
            )}
          </button>
        </>
      )}

      {/* Preview */}
      {state === "preview" && result && (
        <div className="space-y-4">
          <div className="bg-cream-light rounded-xl p-4">
            <p className="text-sm font-medium text-dark mb-2">Summary</p>
            <p className="text-sm text-dark-lighter">{result.summary}</p>
            <p className="text-xs text-primary mt-2 font-medium">{result.changeCount} changes detected</p>
          </div>

          <PreviewFields merged={result.mergedProfile} existing={profile} />

          <div className="flex gap-3">
            <button
              onClick={() => { setState("expanded"); setResult(null); }}
              className="flex-1 py-3 rounded-xl border border-cream-dark text-dark font-medium hover:bg-cream-light transition cursor-pointer"
            >
              Back
            </button>
            <button
              onClick={handleApply}
              className="flex-1 py-3 rounded-xl bg-primary text-white font-medium hover:bg-primary-dark transition cursor-pointer"
            >
              Apply Changes
            </button>
          </div>
        </div>
      )}

      {state === "error" && (
        <button
          onClick={() => setState("expanded")}
          className="w-full py-3 rounded-xl border border-cream-dark text-dark font-medium hover:bg-cream-light transition cursor-pointer"
        >
          Try Again
        </button>
      )}
    </div>
  );
}

function PreviewFields({ merged, existing }: { merged: Record<string, unknown>; existing: UserProfile }) {
  const fields: { key: string; label: string }[] = [
    { key: "goals", label: "Goals" },
    { key: "personalTraits", label: "Traits" },
    { key: "dailyFeelings", label: "Feelings" },
    { key: "biggestChallenges", label: "Challenges" },
    { key: "affirmations", label: "Affirmations" },
    { key: "proudQuality", label: "Proud Quality" },
    { key: "workingOn", label: "Working On" },
    { key: "lovedOnes", label: "Loved Ones" },
    { key: "additionalNotes", label: "Notes" },
  ];

  const changes = fields.filter(({ key }) => {
    const m = merged[key];
    const e = (existing as Record<string, unknown>)[key];
    return JSON.stringify(m) !== JSON.stringify(e);
  });

  if (changes.length === 0) {
    return <p className="text-sm text-dark-lighter italic">No changes to apply.</p>;
  }

  return (
    <div className="space-y-3">
      {changes.map(({ key, label }) => {
        const value = merged[key];
        return (
          <div key={key} className="bg-cream-light/50 rounded-xl p-3">
            <p className="text-xs font-medium text-dark-lighter mb-1">{label}</p>
            {Array.isArray(value) ? (
              <div className="flex flex-wrap gap-1.5">
                {(value as (string | Goal)[]).slice(0, 10).map((item, i) => (
                  <span key={i} className="px-2 py-0.5 bg-primary/10 text-primary text-xs rounded-full">
                    {typeof item === "string" ? item : (item as Goal).text}
                  </span>
                ))}
                {value.length > 10 && (
                  <span className="text-xs text-dark-lighter">+{value.length - 10} more</span>
                )}
              </div>
            ) : (
              <p className="text-sm text-dark">{String(value)}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
