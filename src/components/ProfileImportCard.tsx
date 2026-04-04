import { useState, useRef, useCallback } from "react";
import { Sparkles, Copy, ChevronDown, ChevronUp, Check, X, Loader2, Trash2, GripVertical } from "lucide-react";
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
  const [editableProfile, setEditableProfile] = useState<Record<string, unknown> | null>(null);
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
      setEditableProfile({ ...res.mergedProfile });
      setState("preview");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to parse. Try again.");
      setState("error");
    }
  };

  const handleApply = async () => {
    if (!editableProfile) return;
    setState("loading");
    try {
      await onProfileUpdated(editableProfile as unknown as UserProfile);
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

  const updateField = (key: string, value: unknown) => {
    if (!editableProfile) return;
    setEditableProfile({ ...editableProfile, [key]: value });
  };

  if (state === "collapsed") {
    return (
      <button
        onClick={() => setState("expanded")}
        className="w-full bg-surface backdrop-blur-sm rounded-2xl p-5 border border-[rgba(168,230,207,0.3)] flex items-center justify-between hover:bg-surface-hover transition cursor-pointer"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-surface-strong rounded-xl flex items-center justify-center">
            <Sparkles size={20} className="text-accent" />
          </div>
          <div className="text-left">
            <p className="font-semibold text-white">Import from AI</p>
            <p className="text-sm text-text-muted">Paste info from ChatGPT, Gemini, etc.</p>
          </div>
        </div>
        <ChevronDown size={18} className="text-text-muted" />
      </button>
    );
  }

  if (state === "success") {
    return (
      <div className="bg-surface backdrop-blur-sm rounded-2xl p-6 border border-[rgba(168,230,207,0.3)] text-center">
        <div className="w-14 h-14 bg-success/20 rounded-full flex items-center justify-center mx-auto mb-3">
          <Check size={28} className="text-success" />
        </div>
        <p className="font-semibold text-white">Profile updated!</p>
        <p className="text-sm text-text-muted mt-1">{result?.changeCount} changes applied</p>
      </div>
    );
  }

  return (
    <div className="bg-surface backdrop-blur-sm rounded-2xl p-6 border border-[rgba(168,230,207,0.3)] space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles size={20} className="text-accent" />
          <h3 className="font-semibold text-white">Import from AI</h3>
        </div>
        <button onClick={() => { setState("collapsed"); setError(""); }} className="text-text-muted hover:text-white transition cursor-pointer">
          <ChevronUp size={20} />
        </button>
      </div>

      {/* AI extraction prompt */}
      <div>
        <button
          onClick={() => setShowPrompt(!showPrompt)}
          className="text-sm text-accent font-medium hover:text-accent-light transition cursor-pointer"
        >
          {showPrompt ? "Hide" : "Step 1:"} Copy a prompt to ask your AI about you
        </button>
        {showPrompt && (
          <div className="mt-2 bg-surface-hover rounded-xl p-4 relative border border-white/5">
            <pre className="text-sm text-text-secondary whitespace-pre-wrap font-sans leading-relaxed max-h-40 overflow-y-auto">
              {getExtractionPrompt(profile)}
            </pre>
            <button
              onClick={handleCopyPrompt}
              className="mt-2 flex items-center gap-1.5 text-sm font-medium text-accent hover:text-accent-light transition cursor-pointer"
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? "Copied!" : "Copy prompt"}
            </button>
          </div>
        )}
      </div>

      {/* Text input */}
      {state !== "preview" && (
        <>
          <div>
            <label className="block text-sm text-text-muted mb-1">
              {showPrompt ? "Step 2:" : ""} Paste the AI's response (or any text about yourself)
            </label>
            <textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Paste anything here — goals, journal entries, AI conversations, notes about yourself..."
              rows={5}
              className="w-full px-4 py-3 rounded-xl border border-white/15 bg-surface text-white placeholder:text-text-disabled focus:outline-none focus:ring-2 focus:ring-accent/40 resize-none"
            />
          </div>

          {error && (
            <div className="bg-error/15 text-error rounded-lg p-3 flex items-center gap-2 border border-error/20">
              <X size={18} />
              {error}
            </div>
          )}

          <button
            onClick={handleParse}
            disabled={!rawText.trim() || state === "loading"}
            className="w-full py-3.5 rounded-xl bg-accent text-primary-deep font-semibold hover:bg-accent-light transition disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
          >
            {state === "loading" ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <Sparkles size={18} />
                Analyze & Preview
              </>
            )}
          </button>
        </>
      )}

      {/* Interactive Preview */}
      {state === "preview" && result && editableProfile && (
        <div className="space-y-4">
          <div className="bg-surface-hover rounded-xl p-4 border border-white/5">
            <p className="font-medium text-white mb-1">Summary</p>
            <p className="text-text-muted">{result.summary}</p>
            <p className="text-sm text-accent mt-2 font-medium">{result.changeCount} changes detected</p>
          </div>

          <PreviewEditor
            merged={editableProfile}
            existing={profile}
            onUpdate={updateField}
          />

          <div className="flex gap-3">
            <button
              onClick={() => { setState("expanded"); setResult(null); setEditableProfile(null); }}
              className="flex-1 py-3.5 rounded-xl border border-white/15 text-white font-medium hover:bg-surface transition cursor-pointer"
            >
              Back
            </button>
            <button
              onClick={handleApply}
              className="flex-1 py-3.5 rounded-xl bg-accent text-primary-deep font-semibold hover:bg-accent-light transition cursor-pointer"
            >
              Apply Changes
            </button>
          </div>
        </div>
      )}

      {state === "error" && (
        <button
          onClick={() => setState("expanded")}
          className="w-full py-3.5 rounded-xl border border-white/15 text-white font-medium hover:bg-surface transition cursor-pointer"
        >
          Try Again
        </button>
      )}
    </div>
  );
}

/* ── Interactive Preview Editor ── */

function PreviewEditor({
  merged, existing, onUpdate,
}: {
  merged: Record<string, unknown>;
  existing: UserProfile;
  onUpdate: (key: string, value: unknown) => void;
}) {
  const fields: { key: string; label: string; type: "goals" | "chips" | "text" }[] = [
    { key: "goals", label: "Goals", type: "goals" },
    { key: "personalTraits", label: "Traits", type: "chips" },
    { key: "dailyFeelings", label: "Feelings", type: "chips" },
    { key: "biggestChallenges", label: "Challenges", type: "chips" },
    { key: "affirmations", label: "Affirmations", type: "chips" },
    { key: "proudQuality", label: "Proud Quality", type: "text" },
    { key: "workingOn", label: "Working On", type: "text" },
    { key: "lovedOnes", label: "Loved Ones", type: "text" },
    { key: "additionalNotes", label: "Notes", type: "text" },
  ];

  const changes = fields.filter(({ key }) => {
    const m = merged[key];
    const e = (existing as Record<string, unknown>)[key];
    return JSON.stringify(m) !== JSON.stringify(e);
  });

  if (changes.length === 0) {
    return <p className="text-text-muted italic">No changes to apply.</p>;
  }

  return (
    <div className="space-y-3">
      {changes.map(({ key, label, type }) => (
        <div key={key} className="bg-surface-hover rounded-xl p-4 border border-white/5">
          <p className="text-sm font-medium text-text-muted mb-2">{label}</p>

          {type === "goals" && (
            <GoalPreview
              goals={merged[key] as Goal[]}
              onChange={(goals) => onUpdate(key, goals)}
            />
          )}

          {type === "chips" && (
            <ChipPreview
              items={merged[key] as string[]}
              onChange={(items) => onUpdate(key, items)}
            />
          )}

          {type === "text" && (
            <TextPreview
              value={String(merged[key] ?? "")}
              onChange={(v) => onUpdate(key, v)}
            />
          )}
        </div>
      ))}
    </div>
  );
}

function GoalPreview({ goals, onChange }: { goals: Goal[]; onChange: (goals: Goal[]) => void }) {
  const remove = (id: string) => onChange(goals.filter((g) => g.id !== id));

  const toggleType = (id: string) => {
    onChange(goals.map((g) =>
      g.id === id ? { ...g, type: g.type === "long-term" ? "short-term" : "long-term" } : g
    ));
  };

  const shortGoals = goals.filter((g) => g.type !== "long-term" && g.isActive);
  const longGoals = goals.filter((g) => g.type === "long-term" && g.isActive);

  return (
    <div className="space-y-3">
      {shortGoals.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <p className="text-xs font-medium text-text-muted uppercase tracking-wide">Short-term</p>
            <p className="text-xs text-text-disabled italic">hold & drag to switch</p>
          </div>
          <div className="space-y-1.5">
            {shortGoals.map((g) => (
              <DraggableGoal key={g.id} goal={g} onToggle={() => toggleType(g.id)} onRemove={() => remove(g.id)} />
            ))}
          </div>
        </div>
      )}
      {longGoals.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <p className="text-xs font-medium text-text-muted uppercase tracking-wide">Long-term</p>
            {shortGoals.length === 0 && <p className="text-xs text-text-disabled italic">hold & drag to switch</p>}
          </div>
          <div className="space-y-1.5">
            {longGoals.map((g) => (
              <DraggableGoal key={g.id} goal={g} onToggle={() => toggleType(g.id)} onRemove={() => remove(g.id)} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

const DRAG_THRESHOLD = 50;

function DraggableGoal({ goal, onToggle, onRemove }: { goal: Goal; onToggle: () => void; onRemove: () => void }) {
  const [translateY, setTranslateY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startY = useRef(0);
  const hasCrossedThreshold = Math.abs(translateY) > DRAG_THRESHOLD;

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    // Only respond to the grip handle area
    const target = e.target as HTMLElement;
    if (!target.closest("[data-drag-handle]")) return;

    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    startY.current = e.clientY;
    setIsDragging(true);
    setTranslateY(0);
  }, []);

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (!isDragging) return;
    e.preventDefault();
    setTranslateY(e.clientY - startY.current);
  }, [isDragging]);

  const onPointerUp = useCallback(() => {
    if (!isDragging) return;
    if (Math.abs(translateY) > DRAG_THRESHOLD) {
      onToggle();
    }
    setTranslateY(0);
    setIsDragging(false);
  }, [isDragging, translateY, onToggle]);

  return (
    <div
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      className="select-none"
      style={{
        transform: isDragging ? `translateY(${translateY}px) scale(${isDragging ? 1.03 : 1})` : undefined,
        transition: isDragging ? "none" : "transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)",
        zIndex: isDragging ? 100 : undefined,
        position: "relative",
      }}
    >
      <div
        className="flex items-center gap-2 rounded-lg px-3 py-2.5 transition-colors"
        style={{
          backgroundColor: hasCrossedThreshold
            ? "rgba(168, 230, 207, 0.15)"  // Green hint like the app
            : "rgba(90, 49, 109, 0.3)",     // Default purple surface
        }}
      >
        {/* Drag handle */}
        <div data-drag-handle className="shrink-0 cursor-grab active:cursor-grabbing touch-none p-1 -ml-1">
          <GripVertical size={18} className="text-text-muted" />
        </div>

        {/* Type badge */}
        <span
          className={`shrink-0 text-xs px-2 py-0.5 rounded ${
            goal.type === "long-term"
              ? "bg-accent-dark/30 text-accent"
              : "bg-primary/50 text-primary-light"
          }`}
        >
          {goal.type === "long-term" ? "Long" : "Short"}
        </span>

        {/* Goal text */}
        <p className="flex-1 text-sm text-white line-clamp-2">{goal.text}</p>

        {/* Remove */}
        <button onClick={onRemove} className="shrink-0 text-text-muted hover:text-error transition cursor-pointer p-1">
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
}

function ChipPreview({ items, onChange }: { items: string[]; onChange: (items: string[]) => void }) {
  const remove = (index: number) => onChange(items.filter((_, i) => i !== index));

  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item, i) => (
        <span key={i} className="inline-flex items-center gap-1.5 px-3 py-1 bg-surface-strong text-accent text-sm rounded-full">
          {item}
          <button onClick={() => remove(i)} className="text-text-muted hover:text-error transition cursor-pointer">
            <X size={14} />
          </button>
        </span>
      ))}
      {items.length === 0 && <p className="text-sm text-text-muted italic">All removed</p>}
    </div>
  );
}

function TextPreview({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  if (editing) {
    return (
      <div className="space-y-2">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={2}
          className="w-full px-3 py-2 rounded-lg border border-white/15 bg-surface text-white text-sm focus:outline-none focus:ring-2 focus:ring-accent/40 resize-none"
          autoFocus
        />
        <div className="flex gap-2">
          <button
            onClick={() => { onChange(draft); setEditing(false); }}
            className="px-4 py-1.5 rounded-lg bg-accent text-primary-deep text-sm font-medium cursor-pointer"
          >
            Save
          </button>
          <button
            onClick={() => { setDraft(value); setEditing(false); }}
            className="px-4 py-1.5 rounded-lg border border-white/15 text-white text-sm cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      onClick={() => setEditing(true)}
      className="text-left text-white w-full hover:bg-surface rounded-lg p-1 -m-1 transition cursor-pointer"
    >
      {value || <span className="text-text-muted italic">Empty</span>}
    </button>
  );
}
