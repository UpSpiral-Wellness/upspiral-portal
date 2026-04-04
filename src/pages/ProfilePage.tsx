import { useEffect, useState } from "react";
import { useAuth } from "../lib/auth-context";
import { getProfile, saveProfile, PERSONAL_TRAITS, DAILY_FEELINGS, BIGGEST_CHALLENGES } from "../lib/profile";
import type { UserProfile, Goal } from "../types/UserProfile";
import Header from "../components/Header";
import ProfileImportCard from "../components/ProfileImportCard";
import EditModal from "../components/EditModal";
import {
  Target, Brain, Heart, Mountain, Star, Sparkles,
  Timer, Pencil, ChevronDown, ChevronUp,
} from "lucide-react";

type EditSection =
  | null
  | "name"
  | "traits"
  | "feelings"
  | "challenges"
  | "proudQuality"
  | "workingOn"
  | "goals"
  | "affirmations"
  | "meditation"
  | "lovedOnes"
  | "notes";

export default function ProfilePage() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editSection, setEditSection] = useState<EditSection>(null);
  const [goalsExpanded, setGoalsExpanded] = useState(true);

  useEffect(() => {
    if (!user) return;
    getProfile(user.uid)
      .then((p) => {
        setProfile(p);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Failed to load profile:", err);
        setError(`${err?.code || "error"}: ${err.message} (uid: ${user.uid.slice(0, 8)}, email: ${user.email})`);
        setLoading(false);
      });
  }, [user]);

  const handleSave = async (updates: Partial<UserProfile>) => {
    if (!user || !profile) return;
    const updated = { ...profile, ...updates };
    setProfile(updated);
    setEditSection(null);
    await saveProfile(user.uid, updated);
  };

  const handleImportUpdate = async (updatedProfile: UserProfile) => {
    if (!user) return;
    setProfile(updatedProfile);
    await saveProfile(user.uid, updatedProfile);
  };

  if (loading) {
    return (
      <div className="min-h-screen">
        <Header />
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <div className="w-8 h-8 border-3 border-accent border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-text-muted">Loading profile...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen">
        <Header />
        <div className="max-w-2xl mx-auto px-4 py-12 text-center">
          <div className="bg-error/15 text-error rounded-2xl p-6 border border-error/20">
            <h2 className="text-lg font-semibold mb-2">Error loading profile</h2>
            <p className="text-sm">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen">
        <Header />
        <div className="max-w-2xl mx-auto px-4 py-12 text-center">
          <h2 className="text-xl font-semibold text-white mb-2">No profile found</h2>
          <p className="text-text-muted">
            Complete onboarding in the UpSpiral app first, then come back here to view and edit your profile.
          </p>
        </div>
      </div>
    );
  }

  const shortGoals = profile.goals?.filter((g) => g.type !== "long-term" && g.isActive) ?? [];
  const longGoals = profile.goals?.filter((g) => g.type === "long-term" && g.isActive) ?? [];

  return (
    <div className="min-h-screen">
      <Header />

      <main className="max-w-2xl mx-auto px-4 py-8 space-y-4">
        {/* Profile header */}
        <div className="bg-surface backdrop-blur-sm rounded-2xl p-6 border border-white/10">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-surface-strong rounded-full flex items-center justify-center">
              <span className="text-2xl font-bold text-accent">
                {profile.name?.[0]?.toUpperCase() ?? "?"}
              </span>
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-semibold text-white">{profile.name ?? "No name set"}</h1>
                <button onClick={() => setEditSection("name")} className="text-text-muted hover:text-accent transition cursor-pointer">
                  <Pencil size={14} />
                </button>
              </div>
              {profile.namePronunciation && (
                <p className="text-sm text-text-muted">({profile.namePronunciation})</p>
              )}
              {profile.pronouns && (
                <p className="text-sm text-text-muted">{profile.pronouns}</p>
              )}
              <p className="text-sm text-text-muted mt-1">{user?.email}</p>
            </div>
          </div>
        </div>

        {/* AI Import */}
        <ProfileImportCard profile={profile} onProfileUpdated={handleImportUpdate} />

        {/* Goals */}
        <Section
          icon={<Target size={18} />}
          title="Goals"
          onEdit={() => setEditSection("goals")}
          collapsible
          expanded={goalsExpanded}
          onToggle={() => setGoalsExpanded(!goalsExpanded)}
        >
          {goalsExpanded && (
            <div className="space-y-4">
              {shortGoals.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-text-muted uppercase tracking-wide mb-2">Short-term</p>
                  <div className="space-y-2">
                    {shortGoals.map((g) => (
                      <GoalItem key={g.id} goal={g} />
                    ))}
                  </div>
                </div>
              )}
              {longGoals.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-text-muted uppercase tracking-wide mb-2">Long-term</p>
                  <div className="space-y-2">
                    {longGoals.map((g) => (
                      <GoalItem key={g.id} goal={g} />
                    ))}
                  </div>
                </div>
              )}
              {shortGoals.length === 0 && longGoals.length === 0 && (
                <p className="text-sm text-text-muted italic">No goals set yet</p>
              )}
            </div>
          )}
        </Section>

        {/* Personal traits */}
        <Section icon={<Brain size={18} />} title="Personal Traits" onEdit={() => setEditSection("traits")}>
          <ChipList items={profile.personalTraits} empty="No traits selected" />
        </Section>

        {/* Feelings */}
        <Section icon={<Heart size={18} />} title="Daily Feelings" onEdit={() => setEditSection("feelings")}>
          <ChipList items={profile.dailyFeelings} empty="No feelings selected" />
        </Section>

        {/* Challenges */}
        <Section icon={<Mountain size={18} />} title="Biggest Challenges" onEdit={() => setEditSection("challenges")}>
          <ChipList items={profile.biggestChallenges} empty="No challenges selected" />
        </Section>

        {/* Proud quality */}
        <Section icon={<Star size={18} />} title="What I'm Proud Of" onEdit={() => setEditSection("proudQuality")}>
          <p className="text-sm text-text-secondary">{profile.proudQuality || <span className="italic text-text-muted">Not set</span>}</p>
        </Section>

        {/* Working on */}
        <Section icon={<Sparkles size={18} />} title="Currently Working On" onEdit={() => setEditSection("workingOn")}>
          <p className="text-sm text-text-secondary">{profile.workingOn || <span className="italic text-text-muted">Not set</span>}</p>
        </Section>

        {/* Affirmations */}
        <Section icon={<Star size={18} />} title="Affirmations" onEdit={() => setEditSection("affirmations")}>
          {profile.affirmations?.length ? (
            <ul className="space-y-1">
              {profile.affirmations.map((a, i) => (
                <li key={i} className="text-sm text-text-secondary pl-4 relative before:content-[''] before:absolute before:left-0 before:top-2 before:w-1.5 before:h-1.5 before:bg-accent/50 before:rounded-full">
                  {a}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-text-muted italic">No affirmations yet</p>
          )}
        </Section>

        {/* Meditation preferences */}
        <Section icon={<Timer size={18} />} title="Meditation Preferences" onEdit={() => setEditSection("meditation")}>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-text-muted text-xs">Duration</p>
              <p className="text-white font-medium">{profile.meditationPreferences?.length ?? 5} min</p>
            </div>
            <div>
              <p className="text-text-muted text-xs">Tone</p>
              <p className="text-white font-medium capitalize">{profile.meditationPreferences?.tone ?? "balanced"}</p>
            </div>
            {profile.meditationPreferences?.spiritualBoost && (
              <div>
                <p className="text-text-muted text-xs">Spiritual term</p>
                <p className="text-white font-medium">{profile.meditationPreferences.spiritualTerm ?? "Universe"}</p>
              </div>
            )}
          </div>
        </Section>

        {/* Loved ones */}
        <Section icon={<Heart size={18} />} title="Loved Ones" onEdit={() => setEditSection("lovedOnes")}>
          <p className="text-sm text-text-secondary">{profile.lovedOnes || <span className="italic text-text-muted">Not set</span>}</p>
        </Section>

        {/* Additional notes */}
        <Section icon={<Pencil size={18} />} title="Additional Notes" onEdit={() => setEditSection("notes")}>
          <p className="text-sm text-text-secondary whitespace-pre-wrap">{profile.additionalNotes || <span className="italic text-text-muted">No notes</span>}</p>
        </Section>

        {/* Stats footer */}
        {(profile.meditationStreak || profile.totalMeditationMinutes) && (
          <div className="bg-surface backdrop-blur-sm rounded-2xl p-6 border border-white/10">
            <h3 className="text-sm font-medium text-text-muted mb-3">Your Journey</h3>
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <p className="text-2xl font-bold text-accent">{profile.meditationStreak ?? 0}</p>
                <p className="text-xs text-text-muted">Day streak</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-accent">{profile.totalMeditationMinutes ?? 0}</p>
                <p className="text-xs text-text-muted">Total minutes</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-accent">
                  {profile.lastMeditationDate
                    ? new Date(profile.lastMeditationDate).toLocaleDateString(undefined, { month: "short", day: "numeric" })
                    : "—"}
                </p>
                <p className="text-xs text-text-muted">Last session</p>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Edit modals */}
      {editSection && (
        <EditModal
          section={editSection}
          profile={profile}
          onSave={handleSave}
          onClose={() => setEditSection(null)}
          options={{ traits: PERSONAL_TRAITS, feelings: DAILY_FEELINGS, challenges: BIGGEST_CHALLENGES }}
        />
      )}
    </div>
  );
}

function Section({
  icon, title, onEdit, children, collapsible, expanded, onToggle,
}: {
  icon: React.ReactNode;
  title: string;
  onEdit: () => void;
  children: React.ReactNode;
  collapsible?: boolean;
  expanded?: boolean;
  onToggle?: () => void;
}) {
  return (
    <div className="bg-surface backdrop-blur-sm rounded-2xl p-6 border border-white/10">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="text-accent">{icon}</span>
          <h3 className="text-sm font-semibold text-white">{title}</h3>
          {collapsible && (
            <button onClick={onToggle} className="text-text-muted hover:text-white transition cursor-pointer">
              {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
          )}
        </div>
        <button onClick={onEdit} className="text-xs text-accent font-medium hover:text-accent-light transition cursor-pointer">
          Edit
        </button>
      </div>
      {children}
    </div>
  );
}

function GoalItem({ goal }: { goal: Goal }) {
  return (
    <div className="flex items-start gap-2 bg-surface-hover rounded-lg px-3 py-2">
      <div className="w-1.5 h-1.5 bg-accent rounded-full mt-1.5 shrink-0" />
      <p className="text-sm text-text-secondary">{goal.text}</p>
    </div>
  );
}

function ChipList({ items, empty }: { items?: string[]; empty: string }) {
  if (!items?.length) return <p className="text-sm text-text-muted italic">{empty}</p>;
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <span key={item} className="px-3 py-1 bg-surface-strong text-accent text-sm rounded-full">
          {item}
        </span>
      ))}
    </div>
  );
}
