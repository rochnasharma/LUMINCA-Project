import { type FormEvent, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Info,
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
import { isSupabaseConfigured, requestPasswordRecovery } from '@/lib/auth';
import { resolveThemeDefinition } from '@/lib/theme';
import type { BrandLogoConfig, ThemeId } from '@/types/study';

interface ForgotPasswordViewProps {
  onBackToSignIn: () => void;
  onBackHome: () => void;
  themeId: ThemeId;
  onSelectTheme: (theme: ThemeId) => void;
  brandConfig?: BrandLogoConfig;
}

export function ForgotPasswordView({
  onBackToSignIn,
  onBackHome,
  themeId,
  onSelectTheme,
  brandConfig,
}: ForgotPasswordViewProps) {
  const emailRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [unconfiguredNotice, setUnconfiguredNotice] = useState<string | null>(
    null,
  );
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const themeDef = resolveThemeDefinition(themeId);
  const supabaseReady = isSupabaseConfigured();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const effectiveEmail = emailRef.current?.value ?? email;
    if (effectiveEmail !== email) setEmail(effectiveEmail);
    setErrorMessage(null);
    setUnconfiguredNotice(null);
    setSuccessMessage(null);
    setLoading(true);

    const redirectTo =
      typeof window !== 'undefined' ? window.location.origin : undefined;

    const result = await requestPasswordRecovery({
      email: effectiveEmail,
      redirectTo,
    });
    setLoading(false);

    if (!result.ok) {
      if (result.unconfigured) {
        setUnconfiguredNotice(result.error);
      } else {
        setErrorMessage(result.error);
      }
      return;
    }

    setSuccessMessage(result.message);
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
          onClick={onBackToSignIn}
          className="h-9 border-border bg-card px-3.5 text-xs text-foreground hover:bg-muted"
        >
          <ArrowLeft className="size-3.5" />
          <span>Back to Sign In</span>
        </Button>

        <ThemeSwitcher
          theme={themeId}
          onSelectTheme={onSelectTheme}
          variant="compact"
        />

        <button
          type="button"
          onClick={onBackHome}
          className="flex cursor-pointer items-center gap-2"
        >
          <BrandLogoMark
            config={brandConfig}
            themeId={themeId}
            context="auth"
          />
        </button>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 pb-10 sm:px-6">
        <div className="luminca-reveal w-full max-w-md space-y-5">
          <div className="space-y-1.5 text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Recover your password
            </h1>
            <p className="text-sm text-muted-foreground">
              Request a password reset email through Supabase Auth.
            </p>
          </div>

          <Card className="luminca-glass-card">
            <CardHeader className="border-b border-border pb-4">
              <CardTitle className="text-base text-foreground">
                Password Reset Request
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                {supabaseReady
                  ? 'Enter the email registered with your LUMINCA account.'
                  : 'Password recovery emails require a configured Supabase Auth provider.'}
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="recovery-email"
                    className="block text-xs font-medium text-foreground"
                  >
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      ref={emailRef}
                      id="recovery-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      disabled={loading}
                      onChange={(event) => {
                        setEmail(event.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="student@university.edu"
                      className="luminca-input h-10 w-full rounded-lg pr-3 pl-9 text-sm placeholder:text-muted-foreground"
                    />
                  </div>
                </div>

                {errorMessage && (
                  <p
                    role="alert"
                    className="luminca-reveal flex items-center gap-1.5 rounded-lg border border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] px-3 py-2 text-xs text-[var(--tone-danger-text)]"
                  >
                    <AlertCircle className="size-3.5 shrink-0" />
                    <span>{errorMessage}</span>
                  </p>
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
                  <span>{loading ? 'Sending...' : 'Send Reset Link'}</span>
                </Button>
              </form>

              <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
                <button
                  type="button"
                  onClick={onBackToSignIn}
                  className="cursor-pointer font-medium hover:text-foreground hover:underline"
                >
                  Return to Sign In
                </button>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
