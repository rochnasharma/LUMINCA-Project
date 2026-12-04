import { type FormEvent, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Compass,
  Eye,
  EyeOff,
  HardDrive,
  Info,
  Lock,
  Mail,
} from 'lucide-react';
import { TopographicFlow } from '@/components/topographic-flow';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

interface SignInViewProps {
  onBack: () => void;
  onSkip: () => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function SignInView({ onBack, onSkip }: SignInViewProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [providerNotice, setProviderNotice] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedEmail = email.trim();

    if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
      setProviderNotice(false);
      setFormError('Enter a valid student email address.');
      return;
    }

    if (password.length < 6) {
      setProviderNotice(false);
      setFormError('Password must be at least 6 characters.');
      return;
    }

    // No external auth provider (Supabase/Firebase) is configured in this local build;
    // never fake an authenticated session—direct the user transparently to Skip for now.
    setFormError(null);
    setProviderNotice(true);
  }

  return (
    <div className="relative flex min-h-screen flex-col bg-[#FAF8F4] text-[#252A36]">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-0 h-[380px] overflow-hidden opacity-45"
      >
        <TopographicFlow
          animateEntrance={false}
          preset="paper"
          backgroundColor="#faf8f4"
          lineColor="#cbd5e1"
          accentColor="#7aa2dc"
          lineStyle="mixed"
          density={4}
          scale={420}
          speed={0.35}
          lineWidth={1}
          opacity={0.28}
          grain={0}
          hover={0}
          height={380}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#FAF8F4]/70 to-[#FAF8F4]" />
      </div>

      <header className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-5 sm:px-6">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onBack}
          className="h-9 border-[#DFD8CA] bg-[#FFFFFF] px-3.5 text-xs text-[#252A36] hover:bg-[#F4F1EA]"
        >
          <ArrowLeft className="size-3.5" />
          <span>Back</span>
        </Button>

        <div className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-lg border border-[#B8CEF0] bg-[#D6E4F8]">
            <Compass className="size-4 text-[#253D66]" />
          </div>
          <span className="text-sm font-semibold tracking-wider text-[#252A36]">
            LUMINCA
          </span>
        </div>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 pb-12 sm:px-6">
        <div className="luminca-reveal w-full max-w-md space-y-5">
          <div className="space-y-1.5 text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-[#252A36] sm:text-3xl">
              Welcome to LUMINCA
            </h1>
            <p className="text-sm text-[#5B6273]">
              Your personalised study workspace starts here.
            </p>
          </div>

          <Card className="luminca-glass-card border-[#EAE4D9]">
            <CardHeader className="border-b border-[#EAE4D9] pb-4">
              <CardTitle className="text-base text-[#252A36]">
                Account Sign In (Optional)
              </CardTitle>
              <CardDescription className="text-xs text-[#5B6273]">
                Sign in when cloud sync is connected, or skip straight into your
                local workspace below.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="signin-email"
                    className="block text-xs font-medium text-[#252A36]"
                  >
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#8A909E]" />
                    <input
                      id="signin-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(event) => {
                        setEmail(event.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder="student@university.edu"
                      aria-invalid={Boolean(formError)}
                      className="luminca-input h-10 w-full rounded-lg pr-3 pl-9 text-sm placeholder:text-[#8A909E]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="signin-password"
                    className="block text-xs font-medium text-[#252A36]"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#8A909E]" />
                    <input
                      id="signin-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder="Enter your password"
                      aria-invalid={Boolean(formError)}
                      className="luminca-input h-10 w-full rounded-lg pr-10 pl-9 text-sm placeholder:text-[#8A909E]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded-md p-1.5 text-[#5B6273] transition-colors hover:bg-[#EAE7DF] hover:text-[#252A36]"
                    >
                      {showPassword ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </button>
                  </div>
                </div>

                {formError && (
                  <p
                    role="alert"
                    className="luminca-reveal flex items-center gap-1.5 rounded-lg border border-[#F4BCB7] bg-[#FCDAD7]/70 px-3 py-2 text-xs text-[#B4362B]"
                  >
                    <AlertCircle className="size-3.5 shrink-0" />
                    <span>{formError}</span>
                  </p>
                )}

                {providerNotice && (
                  <div
                    role="status"
                    className="luminca-reveal flex items-start gap-2 rounded-lg border border-[#B4CEF0] bg-[#EBF3FD] px-3 py-2.5 text-xs leading-relaxed text-[#1F3E68]"
                  >
                    <Info className="mt-0.5 size-4 shrink-0 text-[#2E528E]" />
                    <span>
                      Cloud sign-in is not configured in this local browser
                      build—no account session was faked. Click{' '}
                      <strong>Skip for now</strong> below to continue using
                      LUMINCA with your saved browser data.
                    </span>
                  </div>
                )}

                <Button
                  type="submit"
                  className="h-10 w-full rounded-xl bg-[#252A36] text-sm font-medium text-[#FAF8F4] hover:bg-[#353C4D]"
                >
                  <span>Sign In</span>
                </Button>
              </form>

              <div className="relative py-1">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-[#EAE4D9]" />
                </div>
                <div className="relative flex justify-center text-[11px] uppercase">
                  <span className="bg-[#FFFFFF] px-2.5 text-[#8A909E]">
                    Local MVP Access
                  </span>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                data-click-sound="false"
                onClick={onSkip}
                className="h-11 w-full rounded-xl border-[#B8CEF0] bg-[#D6E4F8]/80 text-sm font-semibold text-[#1E2D47] hover:bg-[#D6E4F8]"
              >
                <span>Skip for now</span>
                <ArrowRight className="size-4" />
              </Button>

              <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-[#5B6273]">
                <HardDrive className="size-3 text-[#2E528E]" />
                <span>
                  All subjects, tasks, and daily plans are preserved locally in
                  your browser.
                </span>
              </p>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
