import { type FormEvent, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  HardDrive,
  Info,
  Lock,
  Mail,
} from 'lucide-react';
import { BrandLogoMark } from '@/components/brand/BrandLogo';
import { GlassSpheresBackdrop } from '@/components/intro/GlassSpheresBackdrop';
import { ThemeSwitcher } from '@/components/theme/ThemeSwitcher';
import { TopographicFlow } from '@/components/topographic-flow';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  isSupabaseConfigured,
  resendConfirmationEmailWithSupabase,
  signInWithSupabase,
} from '@/lib/auth';
import { resolveThemeDefinition } from '@/lib/theme';
import type {
  AuthSession,
  AuthWorkspaceSnapshot,
  BrandLogoConfig,
  ThemeId,
} from '@/types/study';

interface SignInViewProps {
  onBack: () => void;
  onGoRegister: () => void;
  onGoForgotPassword: () => void;
  onSkipGuest: () => void;
  onAuthSuccess: (params: {
    session: AuthSession;
    accountWorkspace: AuthWorkspaceSnapshot | null;
    message: string;
  }) => void;
  onSubmittingChange?: (submitting: boolean) => void;
  externalNotice?: string | null;
  themeId: ThemeId;
  onSelectTheme: (theme: ThemeId) => void;
  brandConfig?: BrandLogoConfig;
}

export function SignInView({
  onBack,
  onGoRegister,
  onGoForgotPassword,
  onSkipGuest,
  onAuthSuccess,
  onSubmittingChange,
  externalNotice = null,
  themeId,
  onSelectTheme,
  brandConfig,
}: SignInViewProps) {
  const emailInputRef = useRef<HTMLInputElement>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [resendingConfirmation, setResendingConfirmation] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formErrorCode, setFormErrorCode] = useState<string | null>(null);
  const [unconfiguredNotice, setUnconfiguredNotice] = useState<string | null>(
    null,
  );
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  useEffect(() => {
    if (externalNotice) {
      setFormError(externalNotice);
      setFormErrorCode(null);
    }
  }, [externalNotice]);

  const themeDef = resolveThemeDefinition(themeId);
  const supabaseReady = isSupabaseConfigured();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const effectiveEmail = emailInputRef.current?.value ?? email;
    const effectivePassword = passwordInputRef.current?.value ?? password;
    if (effectiveEmail !== email) setEmail(effectiveEmail);
    if (effectivePassword !== password) setPassword(effectivePassword);

    setFormError(null);
    setFormErrorCode(null);
    setUnconfiguredNotice(null);
    setSuccessNotice(null);
    setLoading(true);
    onSubmittingChange?.(true);

    let result;
    try {
      result = await signInWithSupabase({
        email: effectiveEmail,
        password: effectivePassword,
        rememberMe,
      });
    } finally {
      onSubmittingChange?.(false);
      setLoading(false);
    }

    if (!result.ok) {
      if (result.unconfigured) {
        setUnconfiguredNotice(result.error);
      } else {
        setFormError(result.error);
        setFormErrorCode(result.errorCode ?? null);
      }
      return;
    }

    if (result.session) {
      setSuccessNotice(result.message);
      onAuthSuccess({
        session: result.session,
        accountWorkspace: result.accountWorkspace ?? null,
        message: result.message,
      });
    }
  }

  async function handleResendConfirmation() {
    const targetEmail = (emailInputRef.current?.value ?? email).trim();
    setResendingConfirmation(true);
    setSuccessNotice(null);
    const res = await resendConfirmationEmailWithSupabase({ email: targetEmail });
    setResendingConfirmation(false);
    if (!res.ok) {
      setFormError(res.error);
      setFormErrorCode(res.errorCode ?? null);
      return;
    }
    setFormError(null);
    setFormErrorCode(null);
    setSuccessNotice(res.message);
  }

  return (
    <div
      data-theme={themeDef.isDark ? 'dark' : 'light'}
      data-luminca-theme={themeDef.id}
      className="luminca-theme-canvas relative flex min-h-dvh flex-col text-foreground"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-0 h-[380px] overflow-hidden opacity-45"
      >
        <TopographicFlow
          key={themeDef.id}
          animateEntrance={false}
          preset={themeDef.topographic.preset}
          backgroundColor={themeDef.topographic.backgroundColor}
          lineColor={themeDef.topographic.lineColor}
          accentColor={themeDef.topographic.accentColor}
          lineStyle="mixed"
          density={4}
          scale={420}
          speed={0.35}
          lineWidth={1}
          opacity={themeDef.topographic.opacity}
          grain={0}
          hover={0}
          height={380}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/70 to-background" />
      </div>
      <GlassSpheresBackdrop themeId={themeId} variant="auth" />

      <header className="relative z-10 mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-2.5 px-4 py-4 sm:px-6 sm:py-5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onBack}
          className="h-9 border-border bg-card px-3.5 text-xs text-foreground hover:bg-muted"
        >
          <ArrowLeft className="size-3.5" />
          <span>Welcome</span>
        </Button>

        <ThemeSwitcher
          theme={themeId}
          onSelectTheme={onSelectTheme}
          variant="compact"
        />

        <BrandLogoMark
          config={brandConfig}
          themeId={themeId}
          context="auth"
        />
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 pb-10 sm:px-6">
        <div className="luminca-reveal w-full max-w-md space-y-5">
          <div className="space-y-1.5 text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Sign in to LUMINCA
            </h1>
            <p className="text-sm text-muted-foreground">
              Continue your personalised study plan and synced progress.
            </p>
          </div>

          <Card className="luminca-glass-card">
            <CardHeader className="border-b border-border pb-4">
              <CardTitle className="text-base text-foreground">
                Account Sign In
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                {supabaseReady
                  ? 'Sign in with your verified Supabase account credentials.'
                  : 'Supabase Auth environment variables are not configured yet. Continue as Guest below to explore locally.'}
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="signin-email"
                    className="block text-xs font-medium text-foreground"
                  >
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      ref={emailInputRef}
                      id="signin-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      disabled={loading}
                      onChange={(event) => {
                        setEmail(event.target.value);
                        if (formError) {
                          setFormError(null);
                          setFormErrorCode(null);
                        }
                      }}
                      placeholder="student@university.edu"
                      aria-invalid={Boolean(formError)}
                      className="luminca-input h-10 w-full rounded-lg pr-3 pl-9 text-sm placeholder:text-muted-foreground"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="signin-password"
                      className="block text-xs font-medium text-foreground"
                    >
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={onGoForgotPassword}
                      className="cursor-pointer text-xs font-medium text-[var(--tone-info-text)] hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      ref={passwordInputRef}
                      id="signin-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      disabled={loading}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        if (formError) {
                          setFormError(null);
                          setFormErrorCode(null);
                        }
                      }}
                      placeholder="Enter your password"
                      aria-invalid={Boolean(formError)}
                      className="luminca-input h-10 w-full rounded-lg pr-10 pl-9 text-sm placeholder:text-muted-foreground"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      {showPassword ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </button>
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(event) => setRememberMe(event.target.checked)}
                    className="size-4 rounded accent-[var(--cta-bg)]"
                  />
                  <span>Remember me on this device</span>
                </label>

                {formError && (
                  <div
                    role="alert"
                    className="luminca-reveal space-y-2 rounded-lg border border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] px-3 py-2.5 text-xs text-[var(--tone-danger-text)]"
                  >
                    <p className="flex items-start gap-1.5">
                      <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                      <span>{formError}</span>
                    </p>
                    {formErrorCode === 'email_not_confirmed' && (
                      <div className="flex flex-wrap items-center gap-2 pl-5">
                        <button
                          type="button"
                          disabled={resendingConfirmation}
                          onClick={() => void handleResendConfirmation()}
                          className="cursor-pointer font-semibold underline underline-offset-2 hover:opacity-85 disabled:opacity-50"
                        >
                          {resendingConfirmation
                            ? 'Resending confirmation...'
                            : 'Resend confirmation email'}
                        </button>
                      </div>
                    )}
                    {formErrorCode === 'invalid_credentials' && (
                      <div className="flex flex-wrap items-center gap-3 pl-5 text-[11px] opacity-90">
                        <button
                          type="button"
                          onClick={onGoForgotPassword}
                          className="cursor-pointer font-semibold underline underline-offset-2 hover:opacity-100"
                        >
                          Reset password
                        </button>
                        <button
                          type="button"
                          onClick={onGoRegister}
                          className="cursor-pointer font-semibold underline underline-offset-2 hover:opacity-100"
                        >
                          Create a new account
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {unconfiguredNotice && (
                  <div
                    role="status"
                    className="luminca-reveal flex items-start gap-2 rounded-lg border border-[var(--tone-warning-border)] bg-[var(--tone-warning-bg)] px-3 py-2.5 text-xs leading-relaxed text-[var(--tone-warning-text)]"
                  >
                    <Info className="mt-0.5 size-4 shrink-0" />
                    <span>{unconfiguredNotice}</span>
                  </div>
                )}

                {successNotice && (
                  <div
                    role="status"
                    className="luminca-reveal flex items-center gap-2 rounded-lg border border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] px-3 py-2 text-xs text-[var(--tone-success-text)]"
                  >
                    <CheckCircle2 className="size-4 shrink-0" />
                    <span>{successNotice}</span>
                  </div>
                )}

                <Button
                  type="submit"
                  loading={loading}
                  success={Boolean(successNotice)}
                  className="h-11 w-full rounded-xl bg-[var(--cta-bg)] text-sm font-medium text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                >
                  <span>{loading ? 'Signing in...' : 'Sign In'}</span>
                </Button>
              </form>

              <p className="text-center text-xs text-muted-foreground">
                New to LUMINCA?{' '}
                <button
                  type="button"
                  onClick={onGoRegister}
                  className="cursor-pointer font-semibold text-foreground underline underline-offset-2 hover:text-[var(--tone-info-text)]"
                >
                  Create Account
                </button>
              </p>

              <div className="relative py-1">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-border" />
                </div>
                <div className="relative flex justify-center text-[11px] uppercase">
                  <span className="bg-card px-2.5 text-muted-foreground">
                    Guest Access
                  </span>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                data-click-sound="false"
                onClick={onSkipGuest}
                className="h-11 w-full rounded-xl border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-sm font-semibold text-[var(--tone-info-text)] hover:opacity-90"
              >
                <span>Continue as Guest</span>
                <ArrowRight className="size-4" />
              </Button>

              <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-muted-foreground">
                <HardDrive className="size-3 text-[var(--tone-info-text)]" />
                <span>
                  Guest study data stays safe locally and can migrate later.
                </span>
              </p>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
