import { type FormEvent, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  Loader2,
  Lock,
} from 'lucide-react';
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
import { updatePasswordWithSupabase } from '@/lib/auth';
import { resolveThemeDefinition } from '@/lib/theme';
import type { ThemeId } from '@/types/study';

interface ResetPasswordViewProps {
  themeId: ThemeId;
  onSelectTheme: (theme: ThemeId) => void;
  onSuccessContinue: () => void;
  onBackToSignIn: () => void;
}

export function ResetPasswordView({
  themeId,
  onSelectTheme,
  onSuccessContinue,
  onBackToSignIn,
}: ResetPasswordViewProps) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const themeDef = resolveThemeDefinition(themeId);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setLoading(true);

    const res = await updatePasswordWithSupabase({
      newPassword,
      confirmPassword,
    });
    setLoading(false);

    if (!res.ok) {
      setErrorMessage(res.error);
      return;
    }

    setSuccessMessage(res.message);
  }

  return (
    <div
      data-theme={themeDef.isDark ? 'dark' : 'light'}
      data-luminca-theme={themeDef.id}
      className="relative flex min-h-dvh flex-col bg-background text-foreground"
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

      <header className="relative z-10 mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-2.5 px-4 py-4 sm:px-6 sm:py-5">
        <div className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-lg border border-[var(--tone-info-border)] bg-[var(--tone-info-bg)]">
            <Compass className="size-4 text-[var(--tone-info-text)]" />
          </div>
          <span className="text-sm font-semibold tracking-wider text-foreground">
            LUMINCA
          </span>
        </div>

        <ThemeSwitcher
          theme={themeId}
          onSelectTheme={onSelectTheme}
          variant="compact"
        />

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onBackToSignIn}
          className="h-9 border-border bg-card px-3.5 text-xs text-foreground hover:bg-muted"
        >
          Back to Sign In
        </Button>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 pb-10 sm:px-6">
        <div className="luminca-reveal w-full max-w-md space-y-5">
          <div className="space-y-1.5 text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Set a new password
            </h1>
            <p className="text-sm text-muted-foreground">
              Choose a strong password to complete your account recovery.
            </p>
          </div>

          <Card className="luminca-glass-card">
            <CardHeader className="border-b border-border pb-4">
              <CardTitle className="text-base text-foreground">
                Update Password
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Use at least 8 characters with both letters and numbers.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="reset-new-password"
                    className="block text-xs font-medium text-foreground"
                  >
                    New password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      id="reset-new-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={newPassword}
                      disabled={loading || Boolean(successMessage)}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="At least 8 chars, letters & numbers"
                      className="luminca-input h-10 w-full rounded-xl pr-10 pl-9 text-sm placeholder:text-muted-foreground"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer p-1 text-muted-foreground hover:text-foreground"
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
                    htmlFor="reset-confirm-password"
                    className="block text-xs font-medium text-foreground"
                  >
                    Confirm new password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      id="reset-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      disabled={loading || Boolean(successMessage)}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="Re-enter new password"
                      className="luminca-input h-10 w-full rounded-xl pr-3 pl-9 text-sm placeholder:text-muted-foreground"
                    />
                  </div>
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-[var(--tone-danger-border)] bg-[var(--tone-danger-bg)] p-3 text-xs text-[var(--tone-danger-text)]"
                  >
                    <AlertCircle className="mt-0.5 size-4 shrink-0" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                {successMessage && (
                  <div className="space-y-2.5">
                    <div
                      role="status"
                      className="flex items-start gap-2 rounded-xl border border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] p-3 text-xs text-[var(--tone-success-text)]"
                    >
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                      <span>{successMessage}</span>
                    </div>
                    <Button
                      type="button"
                      onClick={onSuccessContinue}
                      className="h-10 w-full bg-[var(--cta-bg)] text-sm font-medium text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                    >
                      Open Dashboard
                    </Button>
                  </div>
                )}

                {!successMessage && (
                  <Button
                    type="submit"
                    disabled={loading}
                    className="h-10 w-full bg-[var(--cta-bg)] text-sm font-medium text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        <span>Updating Password...</span>
                      </>
                    ) : (
                      <span>Save New Password</span>
                    )}
                  </Button>
                )}
              </form>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
