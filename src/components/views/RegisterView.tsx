import { type FormEvent, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  Lock,
  Mail,
  User,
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
import { isSupabaseConfigured, registerWithSupabase } from '@/lib/auth';
import { resolveThemeDefinition } from '@/lib/theme';
import type {
  AuthSession,
  AuthWorkspaceSnapshot,
  BrandLogoConfig,
  ThemeId,
} from '@/types/study';

interface RegisterViewProps {
  onBack: () => void;
  onGoSignIn: () => void;
  onContinueGuest: () => void;
  onAuthSuccess: (params: {
    session: AuthSession;
    accountWorkspace: AuthWorkspaceSnapshot | null;
    message: string;
  }) => void;
  onSubmittingChange?: (submitting: boolean) => void;
  themeId: ThemeId;
  onSelectTheme: (theme: ThemeId) => void;
  brandConfig?: BrandLogoConfig;
}

export function RegisterView({
  onBack,
  onGoSignIn,
  onContinueGuest,
  onAuthSuccess,
  onSubmittingChange,
  themeId,
  onSelectTheme,
  brandConfig,
}: RegisterViewProps) {
  const fullNameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmPasswordRef = useRef<HTMLInputElement>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formErrorCode, setFormErrorCode] = useState<string | null>(null);
  const [unconfiguredNotice, setUnconfiguredNotice] = useState<string | null>(
    null,
  );
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const themeDef = resolveThemeDefinition(themeId);
  const supabaseReady = isSupabaseConfigured();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const effectiveName = fullNameRef.current?.value ?? fullName;
    const effectiveEmail = emailRef.current?.value ?? email;
    const effectivePassword = passwordRef.current?.value ?? password;
    const effectiveConfirm = confirmPasswordRef.current?.value ?? confirmPassword;
    if (effectiveName !== fullName) setFullName(effectiveName);
    if (effectiveEmail !== email) setEmail(effectiveEmail);
    if (effectivePassword !== password) setPassword(effectivePassword);
    if (effectiveConfirm !== confirmPassword) setConfirmPassword(effectiveConfirm);

    setFormError(null);
    setFormErrorCode(null);
    setUnconfiguredNotice(null);
    setSuccessMessage(null);
    setLoading(true);
    onSubmittingChange?.(true);

    let result;
    try {
      result = await registerWithSupabase({
        fullName: effectiveName,
        email: effectiveEmail,
        password: effectivePassword,
        confirmPassword: effectiveConfirm,
        acceptedTerms,
        rememberMe: true,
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

    setSuccessMessage(result.message);
    if (result.session) {
      onAuthSuccess({
        session: result.session,
        accountWorkspace: result.accountWorkspace ?? null,
        message: result.message,
      });
    }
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
              Create your LUMINCA account
            </h1>
            <p className="text-sm text-muted-foreground">
              Save your study subjects, deadlines, and progress securely.
            </p>
          </div>

          <Card className="luminca-glass-card">
            <CardHeader className="border-b border-border pb-4">
              <CardTitle className="text-base text-foreground">
                Student Registration
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                {supabaseReady
                  ? 'Fill in your details to register with Supabase Auth.'
                  : 'Requires Supabase environment variables for real cloud signup. Guest mode works right away.'}
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="reg-fullname"
                    className="block text-xs font-medium text-foreground"
                  >
                    Full name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      ref={fullNameRef}
                      id="reg-fullname"
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      disabled={loading}
                      onChange={(event) => {
                        setFullName(event.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder="Rochna Sharma"
                      className="luminca-input h-10 w-full rounded-lg pr-3 pl-9 text-sm placeholder:text-muted-foreground"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="reg-email"
                    className="block text-xs font-medium text-foreground"
                  >
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      ref={emailRef}
                      id="reg-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      disabled={loading}
                      onChange={(event) => {
                        setEmail(event.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder="student@university.edu"
                      className="luminca-input h-10 w-full rounded-lg pr-3 pl-9 text-sm placeholder:text-muted-foreground"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="reg-password"
                    className="block text-xs font-medium text-foreground"
                  >
                    Password (min 8 chars, letters + numbers)
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      ref={passwordRef}
                      id="reg-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={password}
                      disabled={loading}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder="At least 8 characters"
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

                <div className="space-y-1.5">
                  <label
                    htmlFor="reg-confirm"
                    className="block text-xs font-medium text-foreground"
                  >
                    Confirm password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      ref={confirmPasswordRef}
                      id="reg-confirm"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      disabled={loading}
                      onChange={(event) => {
                        setConfirmPassword(event.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder="Re-enter your password"
                      className="luminca-input h-10 w-full rounded-lg pr-3 pl-9 text-sm placeholder:text-muted-foreground"
                    />
                  </div>
                </div>

                <label className="flex cursor-pointer items-start gap-2.5 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(event) => {
                      setAcceptedTerms(event.target.checked);
                      if (formError) setFormError(null);
                    }}
                    className="mt-0.5 size-4 shrink-0 rounded accent-[var(--cta-bg)]"
                  />
                  <span>
                    I acknowledge that my credentials are managed through Supabase Auth and study records respect local &amp; account privacy.
                  </span>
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
                    {formErrorCode === 'user_already_exists' && (
                      <div className="pl-5">
                        <button
                          type="button"
                          onClick={onGoSignIn}
                          className="cursor-pointer font-semibold underline underline-offset-2 hover:opacity-100"
                        >
                          Go to Sign In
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

                {successMessage && (
                  <div
                    role="status"
                    className="luminca-reveal flex items-start gap-2 rounded-lg border border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] px-3 py-2.5 text-xs text-[var(--tone-success-text)]"
                  >
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                    <span>{successMessage}</span>
                  </div>
                )}

                <Button
                  type="submit"
                  loading={loading}
                  success={Boolean(successMessage)}
                  className="h-11 w-full rounded-xl bg-[var(--cta-bg)] text-sm font-medium text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                >
                  <span>
                    {loading ? 'Creating account...' : 'Create Account'}
                  </span>
                </Button>
              </form>

              <p className="text-center text-xs text-muted-foreground">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={onGoSignIn}
                  className="cursor-pointer font-semibold text-foreground underline underline-offset-2 hover:text-[var(--tone-info-text)]"
                >
                  Sign In
                </button>
              </p>

              <Button
                type="button"
                variant="outline"
                data-click-sound="false"
                onClick={onContinueGuest}
                className="h-10 w-full rounded-xl border-border bg-muted/65 text-xs font-medium text-foreground hover:bg-muted"
              >
                <span>Continue as Guest</span>
                <ArrowRight className="size-3.5" />
              </Button>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
