import { useState } from "react";
import { X, Plus, Trash2 } from "lucide-react";
import type { UserProfile, Goal } from "../types/UserProfile";

type EditSection =
  | "name" | "traits" | "feelings" | "challenges" | "proudQuality"
  | "workingOn" | "goals" | "affirmations" | "meditation" | "lovedOnes" | "notes";

interface Props {
  section: EditSection;
  profile: UserProfile;
  onSave: (updates: Partial<UserProfile>) => void;
  onClose: () => void;
  options: {
    traits: string[];
    feelings: string[];
    challenges: string[];
  };
}

export default function EditModal({ section, profile, onSave, onClose, options }: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="bg-dark-light rounded-2xl w-full max-w-lg max-h-[80vh] overflow-y-auto border border-white/10 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 bg-dark-light border-b border-white/10 px-6 py-4 flex items-center justify-between rounded-t-2xl">
          <h2 className="text-lg font-semibold text-cream-light">{sectionTitle(section)}</h2>
          <button onClick={onClose} className="text-muted hover:text-cream-light transition cursor-pointer"><X size={20} /></button>
        </div>
        <div className="p-6">
          <ModalContent section={section} profile={profile} onSave={onSave} options={options} />
        </div>
      </div>
    </div>
  );
}

function sectionTitle(s: EditSection): string {
  const map: Record<EditSection, string> = {
    name: "Edit Name",
    traits: "Personal Traits",
    feelings: "Daily Feelings",
    challenges: "Biggest Challenges",
    proudQuality: "What I'm Proud Of",
    workingOn: "Currently Working On",
    goals: "Edit Goals",
    affirmations: "Affirmations",
    meditation: "Meditation Preferences",
    lovedOnes: "Loved Ones",
    notes: "Additional Notes",
  };
  return map[s];
}

function ModalContent({ section, profile, onSave, options }: Omit<Props, "onClose">) {
  switch (section) {
    case "name":
      return <TextEditor label="Name" value={profile.name ?? ""} onSave={(v) => onSave({ name: v })} />;
    case "proudQuality":
      return <TextEditor label="Quality" value={profile.proudQuality ?? ""} onSave={(v) => onSave({ proudQuality: v })} />;
    case "workingOn":
      return <TextEditor label="Working on" value={profile.workingOn ?? ""} onSave={(v) => onSave({ workingOn: v })} />;
    case "lovedOnes":
      return <TextAreaEditor label="People/things to send love to" value={profile.lovedOnes ?? ""} onSave={(v) => onSave({ lovedOnes: v })} />;
    case "notes":
      return <TextAreaEditor label="Notes" value={profile.additionalNotes ?? ""} onSave={(v) => onSave({ additionalNotes: v })} />;
    case "traits":
      return <ChipSelector selected={profile.personalTraits ?? []} options={options.traits} onSave={(v) => onSave({ personalTraits: v })} />;
    case "feelings":
      return <ChipSelector selected={profile.dailyFeelings ?? []} options={options.feelings} onSave={(v) => onSave({ dailyFeelings: v })} />;
    case "challenges":
      return <ChipSelector selected={profile.biggestChallenges ?? []} options={options.challenges} onSave={(v) => onSave({ biggestChallenges: v })} />;
    case "goals":
      return <GoalEditor goals={profile.goals ?? []} onSave={(v) => onSave({ goals: v })} />;
    case "affirmations":
      return <ListEditor items={profile.affirmations ?? []} onSave={(v) => onSave({ affirmations: v })} placeholder="New affirmation..." />;
    case "meditation":
      return <MeditationEditor prefs={profile.meditationPreferences} onSave={(v) => onSave({ meditationPreferences: v })} />;
    default:
      return null;
  }
}

function TextEditor({ label, value, onSave }: { label: string; value: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(value);
  return (
    <div className="space-y-4">
      <input
        value={v}
        onChange={(e) => setV(e.target.value)}
        placeholder={label}
        className="w-full px-4 py-3 rounded-xl border border-white/10 bg-dark/60 text-cream-light placeholder:text-muted/50 focus:outline-none focus:ring-2 focus:ring-primary/40"
      />
      <button onClick={() => onSave(v)} className="w-full py-3 rounded-xl bg-accent text-primary-dark font-semibold hover:bg-accent-light transition cursor-pointer">
        Save
      </button>
    </div>
  );
}

function TextAreaEditor({ label, value, onSave }: { label: string; value: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(value);
  return (
    <div className="space-y-4">
      <textarea
        value={v}
        onChange={(e) => setV(e.target.value)}
        placeholder={label}
        rows={4}
        className="w-full px-4 py-3 rounded-xl border border-white/10 bg-dark/60 text-cream-light placeholder:text-muted/50 focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
      />
      <button onClick={() => onSave(v)} className="w-full py-3 rounded-xl bg-accent text-primary-dark font-semibold hover:bg-accent-light transition cursor-pointer">
        Save
      </button>
    </div>
  );
}

function ChipSelector({ selected, options, onSave }: { selected: string[]; options: string[]; onSave: (v: string[]) => void }) {
  const [sel, setSel] = useState(new Set(selected));
  const toggle = (item: string) => {
    const next = new Set(sel);
    if (next.has(item)) next.delete(item);
    else next.add(item);
    setSel(next);
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => (
          <button
            key={opt}
            onClick={() => toggle(opt)}
            className={`px-3 py-1.5 rounded-full text-sm font-medium transition cursor-pointer ${
              sel.has(opt)
                ? "bg-primary text-white"
                : "bg-dark-surface text-muted hover:bg-dark-surface-hover hover:text-cream-light"
            }`}
          >
            {opt}
          </button>
        ))}
      </div>
      <button onClick={() => onSave([...sel])} className="w-full py-3 rounded-xl bg-accent text-primary-dark font-semibold hover:bg-accent-light transition cursor-pointer">
        Save
      </button>
    </div>
  );
}

function GoalEditor({ goals, onSave }: { goals: Goal[]; onSave: (v: Goal[]) => void }) {
  const [list, setList] = useState<Goal[]>(goals);
  const [newText, setNewText] = useState("");
  const [newType, setNewType] = useState<"short-term" | "long-term">("short-term");

  const addGoal = () => {
    if (!newText.trim()) return;
    setList([...list, { id: Date.now().toString(), text: newText.trim(), isActive: true, type: newType }]);
    setNewText("");
  };

  const removeGoal = (id: string) => {
    setList(list.filter((g) => g.id !== id));
  };

  const toggleType = (id: string) => {
    setList(list.map((g) => g.id === id ? { ...g, type: g.type === "long-term" ? "short-term" : "long-term" } : g));
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2 max-h-60 overflow-y-auto">
        {list.filter((g) => g.isActive).map((g) => (
          <div key={g.id} className="flex items-center gap-2 bg-dark-surface rounded-lg px-3 py-2">
            <button
              onClick={() => toggleType(g.id)}
              className={`shrink-0 text-xs px-2 py-0.5 rounded-full cursor-pointer ${
                g.type === "long-term" ? "bg-primary/30 text-primary-light" : "bg-accent/20 text-accent"
              }`}
            >
              {g.type === "long-term" ? "Long" : "Short"}
            </button>
            <p className="flex-1 text-sm text-cream-light">{g.text}</p>
            <button onClick={() => removeGoal(g.id)} className="text-muted hover:text-red-400 transition cursor-pointer">
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>

      <div className="flex gap-2">
        <input
          value={newText}
          onChange={(e) => setNewText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addGoal()}
          placeholder="Add a new goal..."
          className="flex-1 px-4 py-2 rounded-xl border border-white/10 bg-dark/60 text-cream-light placeholder:text-muted/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
        />
        <select
          value={newType}
          onChange={(e) => setNewType(e.target.value as "short-term" | "long-term")}
          className="px-3 py-2 rounded-xl border border-white/10 bg-dark/60 text-cream-light text-sm cursor-pointer"
        >
          <option value="short-term">Short</option>
          <option value="long-term">Long</option>
        </select>
        <button onClick={addGoal} className="p-2 bg-primary text-white rounded-xl hover:bg-primary-dark transition cursor-pointer">
          <Plus size={18} />
        </button>
      </div>

      <button onClick={() => onSave(list)} className="w-full py-3 rounded-xl bg-accent text-primary-dark font-semibold hover:bg-accent-light transition cursor-pointer">
        Save Goals
      </button>
    </div>
  );
}

function ListEditor({ items, onSave, placeholder }: { items: string[]; onSave: (v: string[]) => void; placeholder: string }) {
  const [list, setList] = useState(items);
  const [newItem, setNewItem] = useState("");

  const add = () => {
    if (!newItem.trim()) return;
    setList([...list, newItem.trim()]);
    setNewItem("");
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2 max-h-60 overflow-y-auto">
        {list.map((item, i) => (
          <div key={i} className="flex items-center gap-2 bg-dark-surface rounded-lg px-3 py-2">
            <p className="flex-1 text-sm text-cream-light">{item}</p>
            <button onClick={() => setList(list.filter((_, j) => j !== i))} className="text-muted hover:text-red-400 transition cursor-pointer">
              <X size={14} />
            </button>
          </div>
        ))}
      </div>

      <div className="flex gap-2">
        <input
          value={newItem}
          onChange={(e) => setNewItem(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder={placeholder}
          className="flex-1 px-4 py-2 rounded-xl border border-white/10 bg-dark/60 text-cream-light placeholder:text-muted/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
        />
        <button onClick={add} className="p-2 bg-primary text-white rounded-xl hover:bg-primary-dark transition cursor-pointer">
          <Plus size={18} />
        </button>
      </div>

      <button onClick={() => onSave(list)} className="w-full py-3 rounded-xl bg-accent text-primary-dark font-semibold hover:bg-accent-light transition cursor-pointer">
        Save
      </button>
    </div>
  );
}

function MeditationEditor({ prefs, onSave }: {
  prefs?: UserProfile["meditationPreferences"];
  onSave: (v: UserProfile["meditationPreferences"]) => void;
}) {
  const [length, setLength] = useState(prefs?.length ?? 5);
  const [tone, setTone] = useState(prefs?.tone ?? "balanced");
  const [spiritual, setSpiritual] = useState(prefs?.spiritualBoost ?? false);
  const [term, setTerm] = useState(prefs?.spiritualTerm ?? "Universe");

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-cream-light mb-2">Duration: {length} min</label>
        <input
          type="range"
          min={1}
          max={30}
          value={length}
          onChange={(e) => setLength(Number(e.target.value))}
          className="w-full accent-primary"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-cream-light mb-2">Tone</label>
        <div className="flex gap-2">
          {(["calm", "balanced", "motivational"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTone(t)}
              className={`flex-1 py-2 rounded-xl text-sm font-medium capitalize transition cursor-pointer ${
                tone === t ? "bg-primary text-white" : "bg-dark-surface text-muted hover:bg-dark-surface-hover hover:text-cream-light"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <input
          type="checkbox"
          checked={spiritual}
          onChange={(e) => setSpiritual(e.target.checked)}
          className="accent-primary w-4 h-4"
        />
        <label className="text-sm text-cream-light">Include spiritual elements</label>
      </div>

      {spiritual && (
        <input
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Preferred term (Universe, God, Spirit...)"
          className="w-full px-4 py-3 rounded-xl border border-white/10 bg-dark/60 text-cream-light placeholder:text-muted/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
        />
      )}

      <button
        onClick={() => onSave({ length, tone, spiritualBoost: spiritual, spiritualTerm: term, spiritualityLevel: prefs?.spiritualityLevel })}
        className="w-full py-3 rounded-xl bg-accent text-primary-dark font-semibold hover:bg-accent-light transition cursor-pointer"
      >
        Save Preferences
      </button>
    </div>
  );
}
