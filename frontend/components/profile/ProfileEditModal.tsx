"use client";

import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import type { AuthUser } from "@/lib/api";

interface ProfileEditModalProps {
  user: AuthUser;
  onUpdateUsername: (username: string) => Promise<void>;
  onUpdateProfile: (data: {
    name?: string;
    bio?: string;
    location?: string;
    githubUrl?: string;
    twitterUrl?: string;
    portfolioUrl?: string;
    linkedinUrl?: string;
    skills?: string[];
  }) => Promise<void>;
  onClose: () => void;
}

export function ProfileEditModal({
  user,
  onUpdateUsername,
  onUpdateProfile,
  onClose,
}: ProfileEditModalProps) {
  const [usernameDraft, setUsernameDraft] = useState(user.username || "");
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState(user.name || "");
  const [bioDraft, setBioDraft] = useState(user.bio || "");
  const [locationDraft, setLocationDraft] = useState(user.location || "");
  const [githubDraft, setGithubDraft] = useState(user.githubUrl || "");
  const [twitterDraft, setTwitterDraft] = useState(user.twitterUrl || "");
  const [portfolioDraft, setPortfolioDraft] = useState(user.portfolioUrl || "");
  const [linkedinDraft, setLinkedinDraft] = useState(user.linkedinUrl || "");
  const [skillsList, setSkillsList] = useState<string[]>(user.skills || []);
  const [skillInput, setSkillInput] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const handleAddSkill = (e: React.KeyboardEvent | React.MouseEvent) => {
    if ("key" in e && e.key !== "Enter") return;
    e.preventDefault();
    const trimmed = skillInput.trim();
    if (trimmed && !skillsList.includes(trimmed)) {
      setSkillsList([...skillsList, trimmed]);
      setSkillInput("");
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setUsernameError(null);
    try {
      if (usernameDraft !== user.username) {
        await onUpdateUsername(usernameDraft.trim());
      }
      await onUpdateProfile({
        name: nameDraft.trim(),
        bio: bioDraft.trim(),
        location: locationDraft.trim(),
        githubUrl: githubDraft.trim(),
        twitterUrl: twitterDraft.trim(),
        portfolioUrl: portfolioDraft.trim(),
        linkedinUrl: linkedinDraft.trim(),
        skills: skillsList,
      });
      onClose();
    } catch (err) {
      setUsernameError(err instanceof Error ? err.message : "Failed to save profile changes.");
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#0A0A0E] p-6 shadow-2xl max-h-[88vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-white/8 mb-4">
          <h3 className="font-sans text-base font-bold text-white">Configure Profile</h3>
          <button type="button" onClick={onClose} className="text-neutral-400 hover:text-white cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-neutral-300 mb-1">Display Name</label>
            <input
              type="text"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-bg px-3 py-1.5 text-xs text-white outline-none focus:border-white/30"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-300 mb-1">Username Handle</label>
            <input
              type="text"
              value={usernameDraft}
              onChange={(e) => setUsernameDraft(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-bg px-3 py-1.5 text-xs text-white font-mono outline-none focus:border-white/30"
            />
            {usernameError && <p className="text-[11px] text-rose-300 mt-1">{usernameError}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-300 mb-1">Developer Bio</label>
            <textarea
              rows={2}
              value={bioDraft}
              onChange={(e) => setBioDraft(e.target.value)}
              placeholder="Short bio or headline..."
              className="w-full rounded-lg border border-white/10 bg-bg p-2.5 text-xs text-white outline-none focus:border-white/30 resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1">Location</label>
              <input
                type="text"
                maxLength={100}
                value={locationDraft}
                onChange={(e) => setLocationDraft(e.target.value)}
                placeholder="e.g. Bengaluru, India"
                className="w-full rounded-lg border border-white/10 bg-bg px-3 py-1.5 text-xs text-white outline-none focus:border-white/30"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1">Portfolio / Website URL</label>
              <input
                type="url"
                maxLength={200}
                value={portfolioDraft}
                onChange={(e) => setPortfolioDraft(e.target.value)}
                placeholder="https://yoursite.dev"
                className="w-full rounded-lg border border-white/10 bg-bg px-3 py-1.5 text-xs text-white font-mono outline-none focus:border-white/30"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1">GitHub URL</label>
              <input
                type="url"
                maxLength={200}
                value={githubDraft}
                onChange={(e) => setGithubDraft(e.target.value)}
                placeholder="https://github.com/..."
                className="w-full rounded-lg border border-white/10 bg-bg px-3 py-1.5 text-xs text-white font-mono outline-none focus:border-white/30"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1">X / Twitter URL</label>
              <input
                type="url"
                maxLength={200}
                value={twitterDraft}
                onChange={(e) => setTwitterDraft(e.target.value)}
                placeholder="https://x.com/..."
                className="w-full rounded-lg border border-white/10 bg-bg px-3 py-1.5 text-xs text-white font-mono outline-none focus:border-white/30"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1">LinkedIn URL</label>
              <input
                type="url"
                maxLength={200}
                value={linkedinDraft}
                onChange={(e) => setLinkedinDraft(e.target.value)}
                placeholder="https://linkedin.com/in/..."
                className="w-full rounded-lg border border-white/10 bg-bg px-3 py-1.5 text-xs text-white font-mono outline-none focus:border-white/30"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-300 mb-1">
              Tech Skills (Press Enter to add)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={handleAddSkill}
                placeholder="e.g. Go, React, Python"
                className="flex-1 rounded-lg border border-white/10 bg-bg px-3 py-1.5 text-xs text-white outline-none focus:border-white/30 font-mono"
              />
              <button
                type="button"
                onClick={handleAddSkill}
                className="rounded-lg border border-white/10 bg-white/6 px-3 py-1.5 text-xs text-white hover:bg-white/10 cursor-pointer"
              >
                Add
              </button>
            </div>
            {skillsList.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {skillsList.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1 rounded bg-white/6 px-2 py-0.5 text-xs font-mono text-neutral-300"
                  >
                    <span>{skill}</span>
                    <button
                      type="button"
                      onClick={() => setSkillsList(skillsList.filter((s) => s !== skill))}
                      className="text-neutral-500 hover:text-white"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/8">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-3 py-1.5 text-xs text-neutral-400 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-lg bg-white px-4 py-1.5 text-xs font-semibold text-black hover:bg-neutral-200 cursor-pointer disabled:opacity-50"
            >
              {savingProfile ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
