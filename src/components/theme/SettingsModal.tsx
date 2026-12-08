import { type FormEvent, useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Download,
  LogIn,
  LogOut,
  Palette,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BrandLogoSettings } from '@/components/brand/BrandLogoSettings';
import { SoundSettingsControls } from '@/components/theme/QuickSoundControl';
import { ThemeSwitcher } from '@/components/theme/ThemeSwitcher';
import { Button } from '@/components/ui/button';
import { isSupabaseConfigured } from '@/lib/auth';
import { DEFAULT_BRAND_LOGO_CONFIG } from '@/lib/branding';
import { resolveThemeDefinition } from '@/lib/theme';
import { cn } from '@/lib/utils';
import type {
  AuthSession,
  BrandCustomAsset,
  BrandLogoConfig,
  IntroPreference,
  ReturningVisitMode,
  SoundPreference,
  ThemeId,
  UserProfile,
} from '@/types/study';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  theme: ThemeId;
  onSelectTheme: (theme: ThemeId) => void;
  brandConfig?: BrandLogoConfig;
  onUpdateBrandConfig?: (next: BrandLogoConfig) => void;
  onUploadCustomAsset?: (
    variant: 'light' | 'dark',
    file: File,
    fallbackAsset: BrandCustomAsset,
  ) => Promise<BrandCustomAsset>;
  onRemoveCustomAsset?: (variant: 'light' | 'dark' | 'all') => Promise<void> | void;
  soundPrefs: SoundPreference;
  soundBlocked?: boolean;
  onUpdateSoundPrefs: (next: SoundPreference) => void;
  onToggleWelcomeDisabled: () => void;
  onEnableSoundPrompt?: () => void;
  notificationEnabled?: boolean;
  onToggleNotifications?: () => void;
  introPrefs?: IntroPreference;
  onChangeReturningVisitMode?: (mode: ReturningVisitMode) => void;
  onReplayIntro?: () => void;
  authSession?: AuthSession | null;
  userProfile?: UserProfile | null;
  onUpdateProfile?: (
    fullName: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  onOpenAuth?: (mode: 'landing' | 'signin' | 'register') => void;
  onSignOut?: () => void;
  canInstallApp?: boolean;
  isInstalledApp?: boolean;
  isIosSafari?: boolean;
  onInstallApp?: () => void;
  focusSection?: 'sound' | 'theme' | 'brand' | null;
}

export function SettingsModal({
  open,
  onClose,
  theme,
  onSelectTheme,
  brandConfig = DEFAULT_BRAND_LOGO_CONFIG,
  onUpdateBrandConfig,
  onUploadCustomAsset,
  onRemoveCustomAsset,
  soundPrefs,
  soundBlocked = false,
  onUpdateSoundPrefs,
  onToggleWelcomeDisabled,
  onEnableSoundPrompt,
  notificationEnabled = true,
  onToggleNotifications,
  introPrefs,
  onChangeReturningVisitMode,
  onReplayIntro,
  authSession = null,
  userProfile = null,
  onUpdateProfile,
  onOpenAuth,
  onSignOut,
  canInstallApp = false,
  isInstalledApp = false,
  isIosSafari = false,
  onInstallApp,
  focusSection = null,
}: SettingsModalProps) {
  const audioSectionRef = useRef<HTMLElement>(null);
  const brandSectionRef = useRef<HTMLDivElement>(null);
  const [profileNameDraft, setProfileNameDraft] = useState(
    () => userProfile?.fullName ?? authSession?.user.fullName ?? '',
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileStatus, setProfileStatus] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    setProfileNameDraft(
      userProfile?.fullName ?? authSession?.user.fullName ?? '',
    );
    setProfileStatus(null);
  }, [userProfile?.fullName, authSession?.user.fullName, open]);

  async function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!onUpdateProfile) return;
    setSavingProfile(true);
    setProfileStatus(null);
    const res = await onUpdateProfile(profileNameDraft);
    setSavingProfile(false);
    setProfileStatus({
      ok: res.ok,
      message: res.ok
        ? 'Profile updated and synced to your Supabase account.'
        : res.error || 'Could not update profile.',
    });
  }
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || focusSection !== 'sound') return;
    const raf = window.requestAnimationFrame(() => {
      audioSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [open, focusSection]);

  useEffect(() => {
    if (!open || focusSection !== 'brand') return;
    const raf = window.requestAnimationFrame(() => {
      brandSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [open, focusSection]);

  if (!open) return null;

  const activeTheme = resolveThemeDefinition(theme);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="luminca-settings-title"
        className="luminca-glass-card luminca-reveal max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-3xl border p-4 sm:p-6"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Palette className="size-3.5" />
              <span>LUMINCA Preferences</span>
            </div>
            <h2
              id="luminca-settings-title"
              className="text-lg font-semibold text-foreground sm:text-xl"
            >
              Appearance, Intro &amp; Sound Settings
            </h2>
            <p className="text-xs text-muted-foreground">
              Currently using <strong>{activeTheme.label}</strong> (
              {activeTheme.subtitle}). Changes apply immediately and save locally.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            data-sound-effect="modal-close"
            onClick={onClose}
            aria-label="Close settings"
            className="size-9 rounded-full p-0 text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </Button>
        </div>

        <div className="space-y-5 pt-5">
          {/* Website Theme Section */}
          <section aria-labelledby="theme-section-heading" className="space-y-3">
            <div>
              <h3
                id="theme-section-heading"
                className="text-sm font-semibold text-foreground"
              >
                Study Atmosphere Theme
              </h3>
              <p className="text-xs text-muted-foreground">
                Choose a pastel light mood or LUMINCA&apos;s original Midnight Glass Dark Mode.
              </p>
            </div>

            <ThemeSwitcher
              theme={theme}
              onSelectTheme={onSelectTheme}
              variant="cards"
            />
          </section>

          {/* Brand Identity & Custom Logo Section */}
          {onUpdateBrandConfig && (
            <div ref={brandSectionRef}>
              <BrandLogoSettings
                brandConfig={brandConfig}
                theme={theme}
                onUpdateBrandConfig={onUpdateBrandConfig}
                onUploadCustomAsset={onUploadCustomAsset}
                onRemoveCustomAsset={onRemoveCustomAsset}
                isSignedIn={Boolean(authSession?.user)}
              />
            </div>
          )}

          {/* Sound Effects Section (Promoted directly under Themes for instant visibility) */}
          <section
            ref={audioSectionRef}
            aria-labelledby="audio-section-heading"
            className="space-y-3 rounded-2xl border border-border bg-muted/45 p-4"
          >
            <div>
              <h3
                id="audio-section-heading"
                className="flex items-center gap-1.5 text-sm font-semibold text-foreground"
              >
                {soundPrefs.enabled ? (
                  <Volume2 className="size-3.5 text-[var(--tone-info-text)]" />
                ) : (
                  <VolumeX className="size-3.5 text-muted-foreground" />
                )}
                <span>Sound Effects</span>
              </h3>
              <p className="text-xs text-muted-foreground">
                Subtle interaction sounds with customizable themes, 0–100% volume, and per-theme previews.
              </p>
            </div>

            <SoundSettingsControls
              soundPrefs={soundPrefs}
              onUpdateSoundPrefs={onUpdateSoundPrefs}
            />

            {soundBlocked && soundPrefs.enabled && onEnableSoundPrompt && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onEnableSoundPrompt}
                className="h-9 border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-xs text-[var(--tone-info-text)]"
              >
                Enable Browser Audio &amp; Play Welcome Chime
              </Button>
            )}

            <label className="flex cursor-pointer items-center gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={soundPrefs.welcomeDisabled}
                onChange={onToggleWelcomeDisabled}
                className="size-4 rounded accent-[var(--cta-bg)]"
              />
              <span>Disable 2s welcome chime on app startup</span>
            </label>

            {onToggleNotifications && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                <div>
                  <p className="text-xs font-medium text-foreground">
                    Deadline &amp; Study Notifications
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Show upcoming deadline alerts and milestone reminders.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onToggleNotifications}
                  aria-pressed={notificationEnabled}
                  className={cn(
                    'inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-medium transition-colors',
                    notificationEnabled
                      ? 'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]'
                      : 'border-border bg-card text-muted-foreground hover:text-foreground',
                  )}
                >
                  {notificationEnabled ? (
                    <>
                      <Bell className="size-3.5" />
                      <span>Reminders On</span>
                    </>
                  ) : (
                    <>
                      <BellOff className="size-3.5" />
                      <span>Reminders Off</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </section>

          {/* Account Status & Auth Controls */}
          <section
            aria-labelledby="account-section-heading"
            className="space-y-3 rounded-2xl border border-border bg-muted/45 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3
                  id="account-section-heading"
                  className="flex items-center gap-1.5 text-sm font-semibold text-foreground"
                >
                  <ShieldCheck className="size-3.5 text-[var(--tone-info-text)]" />
                  <span>Account &amp; Sync</span>
                </h3>
                <p className="text-xs text-muted-foreground">
                  {authSession
                    ? `Signed in as ${authSession.user.fullName} (${authSession.user.email}).`
                    : isSupabaseConfigured()
                      ? 'Currently using Guest Mode (data saved locally in your browser).'
                      : 'Guest Mode active. Add VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY to enable cloud accounts.'}
                </p>
              </div>

              {authSession && onSignOut ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onClose();
                    onSignOut();
                  }}
                  className="h-9 gap-1.5 border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] px-3 text-xs text-[var(--tone-danger-text)]"
                >
                  <LogOut className="size-3.5" />
                  <span>Sign Out</span>
                </Button>
              ) : (
                onOpenAuth && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      onClose();
                      onOpenAuth('signin');
                    }}
                    className="h-9 gap-1.5 bg-[var(--cta-bg)] px-3 text-xs text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                  >
                    <LogIn className="size-3.5" />
                    <span>Sign In / Register</span>
                  </Button>
                )
              )}
            </div>

            {authSession && onUpdateProfile && (
              <form
                onSubmit={handleProfileSubmit}
                className="space-y-2.5 border-t border-border pt-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  <span className="flex items-center gap-1.5 font-medium text-foreground">
                    <UserCheck className="size-3.5 text-[var(--tone-success-text)]" />
                    Student Profile ({authSession.user.email})
                  </span>
                  {userProfile?.createdAt && (
                    <span className="font-mono">
                      Joined {userProfile.createdAt.slice(0, 10)}
                    </span>
                  )}
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={profileNameDraft}
                    onChange={(e) => {
                      setProfileNameDraft(e.target.value);
                      if (profileStatus) setProfileStatus(null);
                    }}
                    aria-label="Full name"
                    placeholder="Your full name"
                    className="luminca-input h-9 flex-1 rounded-xl px-3 text-xs"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    loading={savingProfile}
                    success={Boolean(profileStatus?.ok)}
                    className="h-9 bg-[var(--cta-bg)] px-3.5 text-xs text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                  >
                    <span>
                      {savingProfile
                        ? 'Saving...'
                        : profileStatus?.ok
                          ? 'Saved'
                          : 'Update Profile'}
                    </span>
                  </Button>
                </div>
                {profileStatus && (
                  <p
                    className={cn(
                      'flex items-center gap-1.5 text-[11px]',
                      profileStatus.ok
                        ? 'text-[var(--tone-success-text)]'
                        : 'text-[var(--tone-danger-text)]',
                    )}
                  >
                    {profileStatus.ok && <CheckCircle2 className="size-3.5" />}
                    <span>{profileStatus.message}</span>
                  </p>
                )}
              </form>
            )}
          </section>

          {/* Opening Intro Preferences & Replay */}
          {(introPrefs || onReplayIntro) && (
            <section
              aria-labelledby="intro-section-heading"
              className="space-y-3 rounded-2xl border border-border bg-muted/45 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3
                    id="intro-section-heading"
                    className="flex items-center gap-1.5 text-sm font-semibold text-foreground"
                  >
                    <Sparkles className="size-3.5 text-[var(--tone-info-text)]" />
                    <span>Opening Experience</span>
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Choose how LUMINCA greets you on returning browser visits.
                  </p>
                </div>

                {onReplayIntro && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      onClose();
                      onReplayIntro();
                    }}
                    className="h-9 gap-1.5 border-border bg-card px-3 text-xs text-foreground hover:bg-muted"
                  >
                    <RotateCcw className="size-3.5" />
                    <span>Replay Intro</span>
                  </Button>
                )}
              </div>

              {introPrefs && onChangeReturningVisitMode && (
                <div
                  role="group"
                  aria-label="Returning visit intro mode"
                  className="grid grid-cols-1 gap-2 sm:grid-cols-2"
                >
                  {(
                    [
                      {
                        id: 'short',
                        label: 'Short welcome transition',
                        hint: 'Quick ~1.5s fade before Dashboard',
                      },
                      {
                        id: 'skip',
                        label: 'Go directly to Dashboard',
                        hint: 'Skip opening screen on return',
                      },
                    ] as const
                  ).map((option) => {
                    const active = introPrefs.returningVisitMode === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onChangeReturningVisitMode(option.id)}
                        className={cn(
                          'cursor-pointer rounded-xl border px-3 py-2 text-left transition-all',
                          active
                            ? 'border-[var(--ring)] bg-card shadow-xs ring-1 ring-[var(--ring)]/40'
                            : 'border-border bg-card/60 text-muted-foreground hover:text-foreground',
                        )}
                      >
                        <div className="text-xs font-semibold text-foreground">
                          {option.label}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {option.hint}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Install LUMINCA as Mobile / Desktop App */}
          <section
            aria-labelledby="pwa-section-heading"
            className="space-y-2.5 rounded-2xl border border-border bg-muted/45 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3
                  id="pwa-section-heading"
                  className="flex items-center gap-1.5 text-sm font-semibold text-foreground"
                >
                  <Smartphone className="size-3.5 text-[var(--tone-info-text)]" />
                  <span>Install on Phone or Desktop</span>
                </h3>
                <p className="text-xs text-muted-foreground">
                  {isInstalledApp
                    ? 'LUMINCA is running in installed standalone app mode.'
                    : isIosSafari
                      ? 'On iPhone/iPad Safari, tap Share and choose "Add to Home Screen".'
                      : 'Install LUMINCA on your Home Screen for full-screen mobile study planning.'}
                </p>
              </div>

              {canInstallApp && onInstallApp && !isInstalledApp && (
                <Button
                  type="button"
                  size="sm"
                  onClick={onInstallApp}
                  className="h-9 gap-1.5 bg-[var(--cta-bg)] px-3.5 text-xs text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                >
                  <Download className="size-3.5" />
                  <span>Install LUMINCA</span>
                </Button>
              )}
            </div>
          </section>
        </div>

        <div className="mt-6 flex justify-end border-t border-border pt-4">
          <Button
            type="button"
            data-sound-effect="settings-save"
            onClick={onClose}
            className="h-10 bg-[var(--cta-bg)] px-6 text-xs font-semibold text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
          >
            Done
          </Button>
        </div>
      </div>
    </div>
  );
}
