'use client';

import { useAuth } from '@/components/AuthProvider';
import { getProgress, PROGRESS_UPDATED_EVENT, type ProgressState } from '@/lib/progressManager';
import { getLevel } from '@/lib/gamification';
import { DEPARTMENT_SOURCES } from '@/lib/constants/departments';
import { validateAvatarFile } from '@/lib/utils';
import { useState, useEffect, useRef, useMemo } from 'react';
import { useMounted } from '@/hooks/useMounted';
import Link from 'next/link';
import { PageSkeleton } from '@/components/ui/LoadingSkeleton';
import {
  User as UserIcon,
  CheckCircle2,
  Camera,
  ArrowLeft,
  Save,
  Pencil,
  Zap,
  Share2,
  Mail,
  BookOpen,
  Check,
  Flame,
  Target,
  Trophy,
  Award,
  AtSign,
  Shield,
  ChevronRight,
  LogOut,
  FileText,
  StickyNote,
  Sparkles,
  X,
} from 'lucide-react';

const MAX_BIO_LENGTH = 280;

function getInitials(name?: string | null, fallback?: string | null): string {
  const source = (name || fallback || 'S').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export default function ProfilePage() {
  const { user, profile, isGuest, profileLoading, updateProfile, signOut } = useAuth();
  const [progress, setProgress] = useState<ProgressState | null>(null);
  const mounted = useMounted();
  const [isEditing, setIsEditing] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const [formData, setFormData] = useState({
    fullName: '',
    username: '',
    major: '',
    bio: '',
    gender: 'male',
  });
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [updateSuccess, setUpdateSuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const majors = useMemo(() => Object.keys(DEPARTMENT_SOURCES).sort(), []);

  useEffect(() => {
    const syncLocal = () => setProgress(getProgress());
    syncLocal();
    window.addEventListener(PROGRESS_UPDATED_EVENT, syncLocal);
    return () => window.removeEventListener(PROGRESS_UPDATED_EVENT, syncLocal);
  }, []);

  useEffect(() => {
    if (profile) {
      setFormData({
        fullName: profile.full_name || '',
        username: profile.username || '',
        major: profile.major || '',
        bio: profile.bio || '',
        gender: profile.gender || 'male',
      });
      setAvatarPreview(profile.avatar_url);
    }
  }, [profile]);

  useEffect(() => {
    return () => {
      if (avatarPreview && avatarPreview.startsWith('blob:')) {
        URL.revokeObjectURL(avatarPreview);
      }
    };
  }, [avatarPreview]);

  const stats = useMemo(() => {
    const xp = progress?.xp ?? 0;
    const streak = progress?.streak ?? 0;
    const answeredCount = Object.keys(progress?.answeredQuestions || {}).length;
    const correctCount = Object.values(progress?.correctAnswers || {}).filter(Boolean).length;
    const accuracy = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;
    const examsCompleted = Object.keys(progress?.completedExams || {}).length;
    const notesCompleted = Object.keys(progress?.completedNotes || {}).length;
    const bytesCompleted = Object.keys(progress?.completedBytes || {}).length;
    return {
      xp,
      streak,
      answeredCount,
      accuracy,
      examsCompleted,
      notesCompleted,
      bytesCompleted,
      levelInfo: getLevel(xp),
    };
  }, [progress]);

  if (!mounted) return <PageSkeleton />;

  if (isGuest && !user) {
    return (
      <div className="max-w-lg mx-auto py-12 px-4">
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant shadow-ambient p-8 text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
            <UserIcon className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-headline-xl font-bold text-on-surface">Guest Profile</h1>
            <p className="text-body-base text-on-surface-variant">
              Your study stats are stored locally in this browser. Create a free account to customize your profile and sync progress across devices.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3 py-2">
            <div className="rounded-xl bg-surface-container p-3">
              <div className="text-headline-xl-mobile font-bold text-primary tabular-nums">
                {stats.xp.toLocaleString()}
              </div>
              <div className="text-label-xs text-on-surface-variant mt-0.5">Local XP</div>
            </div>
            <div className="rounded-xl bg-surface-container p-3">
              <div className="text-headline-xl-mobile font-bold text-secondary tabular-nums">
                {stats.streak}
              </div>
              <div className="text-label-xs text-on-surface-variant mt-0.5">Streak</div>
            </div>
            <div className="rounded-xl bg-surface-container p-3">
              <div className="text-headline-xl-mobile font-bold text-on-surface tabular-nums">
                {stats.answeredCount}
              </div>
              <div className="text-label-xs text-on-surface-variant mt-0.5">Answered</div>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <Link href="/auth/register" className="btn-primary flex-1 text-center">
              Create Free Account
            </Link>
            <Link href="/auth/login" className="btn-secondary flex-1 text-center">
              Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const validationError = validateAvatarFile(file);
      if (validationError) {
        setUpdateError(validationError);
        return;
      }
      setUpdateError(null);
      setAvatarFile(file);
      setAvatarPreview(URL.createObjectURL(file));
    }
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setUpdateError(null);
    setUpdateSuccess(false);

    if (!formData.fullName.trim()) {
      setUpdateError('Full name cannot be empty.');
      return;
    }
    if (formData.username.trim().length < 2) {
      setUpdateError('Username must be at least 2 characters.');
      return;
    }

    const result = await updateProfile({
      full_name: formData.fullName,
      username: formData.username,
      major: formData.major,
      bio: formData.bio,
      gender: formData.gender,
      avatarFile: avatarFile || undefined,
    });

    if (result.error) {
      setUpdateError(result.error);
    } else {
      setUpdateSuccess(true);
      setIsEditing(false);
      setAvatarFile(null);
      setTimeout(() => setUpdateSuccess(false), 3500);
    }
  };

  const cancelEdit = () => {
    if (profile) {
      setFormData({
        fullName: profile.full_name || '',
        username: profile.username || '',
        major: profile.major || '',
        bio: profile.bio || '',
        gender: profile.gender || 'male',
      });
      setAvatarPreview(profile.avatar_url);
    }
    setAvatarFile(null);
    setIsEditing(false);
    setUpdateError(null);
  };

  const handleShareProfile = async () => {
    const { levelInfo, xp } = stats;
    const summary = `ExitPrep · @${profile?.username || 'student'} · Level ${levelInfo.level} ${levelInfo.title} (${xp.toLocaleString()} XP)`;
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      /* ignore clipboard failures */
    }
  };

  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'Student';
  const displayUsername = profile?.username || user?.email?.split('@')[0] || 'student';
  const roleLabel =
    profile?.role === 'admin'
      ? 'Admin'
      : profile?.role === 'moderator'
        ? 'Moderator'
        : 'Student';
  const genderLabel = profile?.gender
    ? profile.gender.charAt(0).toUpperCase() + profile.gender.slice(1)
    : 'Not specified';

  return (
    <div className="max-w-5xl mx-auto space-y-6 py-4">
      {/* Top navigation bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 text-label-sm font-medium text-on-surface-variant hover:text-on-surface transition-colors group"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
          Return to Dashboard
        </Link>
        {updateSuccess && (
          <div
            role="status"
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-secondary-fixed text-on-secondary-fixed text-label-xs font-semibold animate-in fade-in"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Profile saved successfully
          </div>
        )}
      </div>

      {/* Hero Identity Card */}
      <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant shadow-ambient overflow-hidden">
        <div className="relative h-28 sm:h-36 bg-gradient-to-br from-primary to-surface-tint dark:from-[#6d28d9] dark:to-[#a21caf] overflow-hidden">
          <div className="absolute -right-12 -top-12 w-56 h-56 bg-white/10 rounded-full blur-2xl pointer-events-none" />
          <div className="absolute left-10 -bottom-16 w-48 h-48 bg-white/10 rounded-full blur-2xl pointer-events-none" />
          <div className="absolute top-4 right-4 hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm text-white text-label-xs font-semibold">
            <Trophy className="w-3.5 h-3.5" />
            Level {stats.levelInfo.level} · {stats.levelInfo.title}
          </div>
        </div>

        <div className="px-5 sm:px-8 pb-6 sm:pb-7">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 sm:-mt-14 relative z-10">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4 sm:gap-5 min-w-0">
              <div className="relative shrink-0 self-start">
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden bg-surface-container ring-4 ring-surface-container-lowest shadow-md flex items-center justify-center">
                  {avatarPreview ? (
                    <img
                      src={avatarPreview}
                      alt={displayName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-headline-2xl sm:text-headline-3xl font-bold text-primary select-none">
                      {getInitials(profile?.full_name, displayUsername)}
                    </span>
                  )}
                </div>
                {isEditing && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    aria-label="Change avatar image"
                    title="Change avatar image"
                    className="absolute -bottom-1.5 -right-1.5 w-9 h-9 rounded-xl bg-primary text-on-primary border-2 border-surface-container-lowest shadow-sm hover:brightness-110 transition-all flex items-center justify-center"
                  >
                    <Camera className="w-4 h-4" />
                  </button>
                )}
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  aria-label="Upload avatar image"
                  className="hidden"
                  accept="image/png,image/jpeg,image/webp"
                />
              </div>

              <div className="min-w-0 sm:pb-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-headline-xl sm:text-headline-2xl font-bold text-on-surface tracking-tight truncate">
                    {displayName}
                  </h1>
                  <span
                    className={`badge ${
                      profile?.role === 'admin'
                        ? 'bg-error-container text-on-error-container'
                        : profile?.role === 'moderator'
                          ? 'bg-tertiary-fixed text-on-tertiary-fixed'
                          : 'bg-primary/10 text-primary'
                    }`}
                  >
                    {roleLabel}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-label-sm text-on-surface-variant">
                  <span className="inline-flex items-center gap-1">
                    <AtSign className="w-3.5 h-3.5" />
                    {displayUsername}
                  </span>
                  <span className="inline-flex items-center gap-1 truncate">
                    <BookOpen className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {profile?.major || 'Computer Science and Engineering'}
                    </span>
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0 sm:pb-1">
              {!isEditing ? (
                <button
                  type="button"
                  onClick={() => {
                    setUpdateSuccess(false);
                    setIsEditing(true);
                  }}
                  className="btn-primary text-label-sm py-2 px-4 inline-flex items-center gap-2"
                >
                  <Pencil className="w-4 h-4" />
                  Edit Profile
                </button>
              ) : (
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="btn-secondary text-label-sm py-2 px-4 inline-flex items-center gap-2"
                >
                  <X className="w-4 h-4" />
                  Cancel
                </button>
              )}
              <button
                type="button"
                onClick={handleShareProfile}
                className="h-[38px] px-3 rounded-lg bg-surface-container border border-outline-variant hover:border-primary/40 hover:text-primary transition-colors inline-flex items-center gap-1.5 text-label-sm font-medium text-on-surface-variant"
                aria-label="Copy profile summary"
                title="Copy profile summary"
              >
                {copiedShare ? (
                  <>
                    <Check className="w-4 h-4 text-secondary" />
                    <span className="hidden sm:inline text-secondary">Copied</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4" />
                    <span className="hidden sm:inline">Share</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Study Stats Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface-container-lowest rounded-xl border border-outline-variant shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Zap className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-headline-xl-mobile font-bold text-on-surface tabular-nums leading-tight">
              {stats.xp.toLocaleString()}
            </div>
            <div className="text-label-xs text-on-surface-variant mt-0.5">Total XP</div>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-xl border border-outline-variant shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-tertiary/10 text-tertiary flex items-center justify-center shrink-0">
            <Flame className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-headline-xl-mobile font-bold text-on-surface tabular-nums leading-tight">
              {stats.streak}
            </div>
            <div className="text-label-xs text-on-surface-variant mt-0.5">Day Streak</div>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-xl border border-outline-variant shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-secondary/10 text-secondary flex items-center justify-center shrink-0">
            <Target className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-headline-xl-mobile font-bold text-on-surface tabular-nums leading-tight">
              {stats.accuracy}%
            </div>
            <div className="text-label-xs text-on-surface-variant mt-0.5">
              Accuracy ({stats.answeredCount} Qs)
            </div>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-xl border border-outline-variant shadow-sm p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-primary-fixed text-on-primary-fixed flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-headline-xl-mobile font-bold text-on-surface truncate leading-tight">
              {stats.levelInfo.title}
            </div>
            <div className="text-label-xs text-on-surface-variant mt-0.5">
              Rank · Level {stats.levelInfo.level}
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: About + Progress OR Edit Form */}
        <div className="lg:col-span-7 space-y-6">
          {!isEditing ? (
            <>
              {/* About Card */}
              <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant shadow-ambient p-6 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-body-base font-bold text-on-surface">About</h2>
                  {!profile?.bio && (
                    <button
                      type="button"
                      onClick={() => setIsEditing(true)}
                      className="text-label-xs font-semibold text-primary hover:underline"
                    >
                      Add bio
                    </button>
                  )}
                </div>
                <p className="text-body-base text-on-surface-variant leading-relaxed whitespace-pre-line">
                  {profile?.bio ||
                    'Share your exam goals, favorite Computer Science topics, or target graduation year.'}
                </p>
              </section>

              {/* Level & Activity Summary Card */}
              <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant shadow-ambient p-6 space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-body-base font-bold text-on-surface">Level Progress</h2>
                    <p className="text-label-sm text-on-surface-variant mt-0.5">
                      {stats.levelInfo.title === 'Grandmaster'
                        ? 'Maximum rank achieved!'
                        : `${Math.max(0, stats.levelInfo.nextLevelXP - stats.xp).toLocaleString()} XP until next rank`}
                    </p>
                  </div>
                  <span className="text-headline-xl-mobile font-bold text-primary tabular-nums">
                    {stats.levelInfo.progress}%
                  </span>
                </div>

                <div className="progress-bar h-2.5">
                  <div
                    className="progress-bar-fill"
                    style={{ width: `${stats.levelInfo.progress}%` }}
                  />
                </div>

                <div className="grid grid-cols-3 gap-3 pt-1">
                  <div className="rounded-xl bg-surface-container p-3.5 text-center">
                    <FileText className="w-4 h-4 text-primary mx-auto mb-1.5" />
                    <div className="text-body-base font-bold text-on-surface tabular-nums">
                      {stats.examsCompleted}
                    </div>
                    <div className="text-label-xs text-on-surface-variant">Exams Done</div>
                  </div>
                  <div className="rounded-xl bg-surface-container p-3.5 text-center">
                    <StickyNote className="w-4 h-4 text-secondary mx-auto mb-1.5" />
                    <div className="text-body-base font-bold text-on-surface tabular-nums">
                      {stats.notesCompleted}
                    </div>
                    <div className="text-label-xs text-on-surface-variant">Notes Read</div>
                  </div>
                  <div className="rounded-xl bg-surface-container p-3.5 text-center">
                    <Sparkles className="w-4 h-4 text-tertiary mx-auto mb-1.5" />
                    <div className="text-body-base font-bold text-on-surface tabular-nums">
                      {stats.bytesCompleted}
                    </div>
                    <div className="text-label-xs text-on-surface-variant">Bytes Done</div>
                  </div>
                </div>
              </section>
            </>
          ) : (
            <form
              onSubmit={handleSave}
              className="bg-surface-container-lowest rounded-2xl border border-outline-variant shadow-ambient p-6 space-y-5 animate-in fade-in duration-200"
            >
              <div className="flex items-center justify-between border-b border-outline-variant pb-4">
                <div>
                  <h2 className="text-body-base font-bold text-on-surface">Edit Profile</h2>
                  <p className="text-label-xs text-on-surface-variant mt-0.5">
                    Update your public profile details and study track.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="btn-secondary text-label-xs py-1.5 px-3 inline-flex items-center gap-1.5"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Photo
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="profile-full-name" className="label-text">
                    Full Name
                  </label>
                  <input
                    id="profile-full-name"
                    type="text"
                    required
                    value={formData.fullName}
                    onChange={e => setFormData({ ...formData, fullName: e.target.value })}
                    placeholder="Your full name"
                    className="input-field"
                  />
                </div>
                <div>
                  <label htmlFor="profile-username" className="label-text">
                    Username
                  </label>
                  <input
                    id="profile-username"
                    type="text"
                    required
                    minLength={2}
                    value={formData.username}
                    onChange={e => setFormData({ ...formData, username: e.target.value })}
                    placeholder="username"
                    className="input-field"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="profile-major" className="label-text">
                    Academic Major
                  </label>
                  <select
                    id="profile-major"
                    value={formData.major}
                    onChange={e => setFormData({ ...formData, major: e.target.value })}
                    className="input-field"
                  >
                    {!majors.includes(formData.major) && formData.major && (
                      <option value={formData.major}>{formData.major}</option>
                    )}
                    {majors.map(m => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="label-text">Gender</span>
                  <div className="flex bg-surface-container rounded-lg p-1 gap-1 border border-outline-variant h-[42px]">
                    {['Male', 'Female'].map(g => (
                      <label key={g} className="flex-1 text-center cursor-pointer">
                        <input
                          type="radio"
                          name="gender"
                          value={g.toLowerCase()}
                          checked={formData.gender === g.toLowerCase()}
                          onChange={e => setFormData({ ...formData, gender: e.target.value })}
                          className="peer sr-only"
                        />
                        <div className="h-full flex items-center justify-center rounded-md text-label-sm font-medium peer-checked:bg-primary peer-checked:text-on-primary peer-checked:shadow-sm text-on-surface-variant transition-all">
                          {g}
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="profile-bio" className="label-text mb-0">
                    Bio
                  </label>
                  <span className="text-label-xs text-on-surface-variant tabular-nums">
                    {formData.bio.length}/{MAX_BIO_LENGTH}
                  </span>
                </div>
                <textarea
                  id="profile-bio"
                  value={formData.bio}
                  maxLength={MAX_BIO_LENGTH}
                  onChange={e => setFormData({ ...formData, bio: e.target.value })}
                  rows={3}
                  className="input-field min-h-[96px] py-3 resize-none h-auto"
                  placeholder="Share your goals and exam preparation focus..."
                />
              </div>

              {updateError && (
                <div
                  role="alert"
                  className="text-label-sm text-on-error-container bg-error-container/50 border border-error/30 px-4 py-3 rounded-xl font-medium"
                >
                  {updateError}
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row gap-3 pt-2">
                <button type="button" onClick={cancelEdit} className="btn-secondary sm:flex-1">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={profileLoading}
                  className="btn-primary sm:flex-1 inline-flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {profileLoading ? (
                    <div className="w-4 h-4 border-2 border-on-primary/30 border-t-on-primary rounded-full animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  Save Changes
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Right Column: Account Details + Quick Actions */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant shadow-ambient p-6 space-y-4">
            <h2 className="text-body-base font-bold text-on-surface">Account Details</h2>
            <dl className="divide-y divide-outline-variant text-label-sm">
              <div className="py-3 first:pt-0 flex items-center justify-between gap-3">
                <dt className="inline-flex items-center gap-2 text-on-surface-variant shrink-0">
                  <Mail className="w-4 h-4" />
                  Email
                </dt>
                <dd className="font-medium text-on-surface truncate text-right">
                  {user?.email || 'Not set'}
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-3">
                <dt className="inline-flex items-center gap-2 text-on-surface-variant shrink-0">
                  <AtSign className="w-4 h-4" />
                  Username
                </dt>
                <dd className="font-medium text-on-surface truncate text-right">
                  @{displayUsername}
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-3">
                <dt className="inline-flex items-center gap-2 text-on-surface-variant shrink-0">
                  <BookOpen className="w-4 h-4" />
                  Major
                </dt>
                <dd className="font-medium text-on-surface truncate text-right">
                  {profile?.major || 'Computer Science and Engineering'}
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-3">
                <dt className="inline-flex items-center gap-2 text-on-surface-variant shrink-0">
                  <UserIcon className="w-4 h-4" />
                  Gender
                </dt>
                <dd className="font-medium text-on-surface text-right">{genderLabel}</dd>
              </div>
              <div className="py-3 last:pb-0 flex items-center justify-between gap-3">
                <dt className="inline-flex items-center gap-2 text-on-surface-variant shrink-0">
                  <Shield className="w-4 h-4" />
                  Role
                </dt>
                <dd className="font-medium text-on-surface text-right">{roleLabel}</dd>
              </div>
            </dl>
          </section>

          <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant shadow-ambient p-4 space-y-1">
            {[
              { href: '/progress', label: 'Progress & Analytics', icon: Zap },
              { href: '/questions', label: 'Practice Trainer', icon: Target },
              { href: '/exam', label: 'Exit Exam Simulator', icon: Trophy },
            ].map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-surface-container transition-colors group"
              >
                <span className="inline-flex items-center gap-3 text-label-sm font-medium text-on-surface group-hover:text-primary transition-colors">
                  <Icon className="w-4 h-4 text-on-surface-variant group-hover:text-primary transition-colors" />
                  {label}
                </span>
                <ChevronRight className="w-4 h-4 text-on-surface-variant group-hover:translate-x-0.5 transition-transform" />
              </Link>
            ))}

            <div className="pt-1 mt-1 border-t border-outline-variant">
              <button
                type="button"
                onClick={signOut}
                className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-label-sm font-medium text-error hover:bg-error-container/30 transition-colors"
              >
                <span className="inline-flex items-center gap-3">
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
