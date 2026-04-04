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
        className="w-full bg-dark-light/60 backdrop-blur-sm rounded-2xl p-5 border border-white/5 flex items-center justify-between hover:bg-dark-surface-hover transition cursor-pointer"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-primary/20 rounded-xl flex items-center justify-center">
            <Sparkles size={20} className="text-primary-light" />
          </div>
          <div className="text-left">
            <p className="text-sm font-semibold text-cream-light">Import from AI</p>
            <p className="text-xs text-muted">Paste info from ChatGPT, Gemini, etc.</p>
          </div>
        </div>
        <ChevronDown size={18} className="text-muted" />
      </button>
    );
  }

  if (state === "success") {
    return (
      <div className="bg-dark-light/60 backdrop-blur-sm rounded-2xl p-6 border border-white/5 text-center">
        <div className="w-12 h-12 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-3">
          <Check size={24} className="text-green-400" />
        </div>
        <p className="text-sm font-semibold text-cream-light">Profile updated!</p>
        <p className="text-xs text-muted mt-1">{result?.changeCount} changes applied</p>
      </div>
    );
  }

  return (
    <div className="bg-dark-light/60 backdrop-blur-sm rounded-2xl p-6 border border-white/5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles size={18} className="text-primary-light" />
          <h3 className="text-sm font-semibold text-cream-light">Import from AI</h3>
        </div>
        <button onClick={() => { setState("collapsed"); setError(""); }} className="text-muted hover:text-cream-light transition cursor-pointer">
          <ChevronUp size={18} />
        </button>
      </div>

      {/* AI extraction prompt */}
      <div>
        <button
          onClick={() => setShowPrompt(!showPrompt)}
          className="text-xs text-primary-light font-medium hover:text-accent transition cursor-pointer"
        >
          {showPrompt ? "Hide" : "Step 1:"} Copy a prompt to ask your AI about you
        </button>
        {showPrompt && (
          <div className="mt-2 bg-dark-surface rounded-xl p-4 relative border border-white/5">
            <pre className="text-xs text-cream-light whitespace-pre-wrap font-sans leading-relaxed max-h-40 overflow-y-auto">
              {getExtractionPrompt(profile)}
            </pre>
            <button
              onClick={handleCopyPrompt}
              className="mt-2 flex items-center gap-1.5 text-xs font-medium text-primary-light hover:text-accent transition cursor-pointer"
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
            <label className="block text-xs text-muted mb-1">
              {showPrompt ? "Step 2:" : ""} Paste the AI's response (or any text about yourself)
            </label>
            <textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Paste anything here — goals, journal entries, AI conversations, notes about yourself..."
              rows={5}
              className="w-full px-4 py-3 rounded-xl border border-white/10 bg-dark/60 text-cream-light placeholder:text-muted/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
            />
          </div>

          {error && (
            <div className="bg-red-500/10 text-red-400 text-sm rounded-lg p-3 flex items-center gap-2 border border-red-500/20">
              <X size={16} />
              {error}
            </div>
          )}

          <button
            onClick={handleParse}
            disabled={!rawText.trim() || state === "loading"}
            className="w-full py-3 rounded-xl bg-accent text-primary-dark font-semibold hover:bg-accent-light transition disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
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
          <div className="bg-dark-surface rounded-xl p-4 border border-white/5">
            <p className="text-sm font-medium text-cream-light mb-2">Summary</p>
            <p className="text-sm text-muted">{result.summary}</p>
            <p className="text-xs text-accent mt-2 font-medium">{result.changeCount} changes detected</p>
          </div>

          <PreviewFields merged={result.mergedProfile} existing={profile} />

          <div className="flex gap-3">
            <button
              onClick={() => { setState("expanded"); setResult(null); }}
              className="flex-1 py-3 rounded-xl border border-white/10 text-cream-light font-medium hover:bg-dark-surface transition cursor-pointer"
            >
              Back
            </button>
            <button
              onClick={handleApply}
              className="flex-1 py-3 rounded-xl bg-accent text-primary-dark font-semibold hover:bg-accent-light transition cursor-pointer"
            >
              Apply Changes
            </button>
          </div>
        </div>
      )}

      {state === "error" && (
        <button
          onClick={() => setState("expanded")}
          className="w-full py-3 rounded-xl border border-white/10 text-cream-light font-medium hover:bg-dark-surface transition cursor-pointer"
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
    return <p className="text-sm text-muted italic">No changes to apply.</p>;
  }

  return (
    <div className="space-y-3">
      {changes.map(({ key, label }) => {
        const value = merged[key];
        return (
          <div key={key} className="bg-dark-surface rounded-xl p-3 border border-white/5">
            <p className="text-xs font-medium text-muted mb-1">{label}</p>
            {Array.isArray(value) ? (
              <div className="flex flex-wrap gap-1.5">
                {(value as (string | Goal)[]).slice(0, 10).map((item, i) => (
                  <span key={i} className="px-2 py-0.5 bg-primary/20 text-primary-light text-xs rounded-full">
                    {typeof item === "string" ? item : (item as Goal).text}
                  </span>
                ))}
                {value.length > 10 && (
                  <span className="text-xs text-muted">+{value.length - 10} more</span>
                )}
              </div>
            ) : (
              <p className="text-sm text-cream-light">{String(value)}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
