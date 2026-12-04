import {
  ArrowRight,
  BookOpen,
  ClipboardList,
  Clock,
  Compass,
  HardDrive,
  ListOrdered,
  Sparkles,
} from 'lucide-react';
import { LiquidGlassLogo } from '@/components/liquid-glass-logo';
import { TopographicFlow } from '@/components/topographic-flow';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { prefersReducedMotion } from '@/lib/intro';

interface LandingViewProps {
  onGetStarted: () => void;
  counts: {
    subjects: number;
    tasks: number;
  };
}

const HIGHLIGHTS = [
  {
    step: 'Must-Have 01',
    title: 'Subjects, Topics & Confidence',
    description:
      'Organise every course into topics and rate Low, Medium, or High confidence so weak areas stay visible.',
    icon: BookOpen,
    surfaceClass: 'border-[#C3DFCE] bg-[#EAF5EE]',
    iconClass: 'border-[#B4D8C2] bg-[#D8EBE0] text-[#226042]',
  },
  {
    step: 'Must-Have 02',
    title: 'Academic Tasks & Deadlines',
    description:
      'Track assignments, quizzes, and study tasks with due dates, estimated durations, and importance levels.',
    icon: ClipboardList,
    surfaceClass: 'border-[#D3C9F2] bg-[#F1EEFC]',
    iconClass: 'border-[#C5B9EB] bg-[#E5DFF8] text-[#43356E]',
  },
  {
    step: 'Must-Have 03',
    title: 'Prioritised Daily Plan',
    description:
      'Enter the minutes you have today and generate an ordered sequence that never exceeds your available time.',
    icon: ListOrdered,
    surfaceClass: 'border-[#B4CEF0] bg-[#EBF3FD]',
    iconClass: 'border-[#9EC0EC] bg-[#D6E4F8] text-[#1F3E68]',
  },
] as const;

const WORKFLOW_STEPS = [
  {
    number: '01',
    title: 'Add subjects and topic confidence',
    detail: 'Group topics under each course and mark Low, Medium, or High confidence.',
  },
  {
    number: '02',
    title: 'Capture assignments, quizzes & tasks',
    detail: 'Link each task to a subject with its due date, duration in minutes, and importance.',
  },
  {
    number: '03',
    title: 'Enter available minutes today',
    detail: 'Use quick time presets or enter your exact study window for the day.',
  },
  {
    number: '04',
    title: 'Follow your time-capped study plan',
    detail: 'Deterministic scoring puts urgent, high-importance, and low-confidence work first.',
  },
] as const;

export function LandingView({ onGetStarted, counts }: LandingViewProps) {
  function handleExplore() {
    const target = document.getElementById('how-luminca-works');
    if (!target) return;
    target.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'start',
    });
  }

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#FAF8F4] text-[#252A36]">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-0 h-[440px] overflow-hidden opacity-45"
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
          height={440}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#FAF8F4]/70 to-[#FAF8F4]" />
      </div>

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[#EAE4D9] bg-[#FAF8F4]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl border border-[#B8CEF0] bg-[#D6E4F8]">
              <Compass className="size-4 text-[#253D66]" />
            </div>
            <div>
              <span className="text-sm font-semibold tracking-wider text-[#252A36]">
                LUMINCA
              </span>
              <span className="ml-2 hidden text-xs text-[#5B6273] sm:inline">
                Personalised Study Planner
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleExplore}
              className="hidden h-9 text-xs text-[#5B6273] hover:bg-[#EAE7DF] hover:text-[#252A36] sm:inline-flex"
            >
              Explore LUMINCA
            </Button>
            <Button
              type="button"
              size="sm"
              data-click-sound="false"
              onClick={onGetStarted}
              className="h-9 bg-[#252A36] px-4 text-xs font-medium text-[#FAF8F4] hover:bg-[#353C4D]"
            >
              <span>Get Started</span>
              <ArrowRight className="size-3.5" />
            </Button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl space-y-16 px-4 py-10 sm:px-6 md:py-14 lg:px-8">
        {/* Hero Section */}
        <section className="luminca-glass-card rounded-3xl border border-[#EAE4D9] p-6 sm:p-8 lg:p-10">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
            <div className="space-y-6 lg:col-span-7">
              <div className="space-y-3.5">
                <Badge
                  variant="outline"
                  className="border-[#B4CEF0] bg-[#EBF3FD] px-3 py-1 text-xs font-medium text-[#1F3E68]"
                >
                  <Sparkles className="size-3 text-[#2E528E]" />
                  <span>Personalised Study Planner</span>
                </Badge>
                <h1 className="text-3xl leading-[1.15] font-semibold tracking-tight text-[#252A36] sm:text-4xl lg:text-[2.75rem]">
                  Make every study session count.
                </h1>
                <p className="max-w-xl text-sm leading-relaxed text-[#5B6273] sm:text-base">
                  Understand what needs your attention, organise your academic
                  work and build a study plan around the time you actually have.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="button"
                  data-click-sound="false"
                  onClick={onGetStarted}
                  className="h-11 rounded-xl bg-[#252A36] px-6 text-sm font-medium text-[#FAF8F4] shadow-sm hover:bg-[#353C4D]"
                >
                  <span>Get Started</span>
                  <ArrowRight className="size-4" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleExplore}
                  className="h-11 rounded-xl border-[#B8CEF0] bg-[#D6E4F8]/70 px-5 text-sm font-medium text-[#1E2D47] hover:bg-[#D6E4F8]"
                >
                  Explore LUMINCA
                </Button>
              </div>

              {(counts.subjects > 0 || counts.tasks > 0) && (
                <div className="inline-flex items-center gap-2 rounded-xl border border-[#EAE4D9] bg-[#F8F6F0] px-3.5 py-2 text-xs text-[#5B6273]">
                  <HardDrive className="size-3.5 text-[#2E528E]" />
                  <span>
                    Saved in this browser:{' '}
                    <strong className="font-mono text-[#252A36] tabular-nums">
                      {counts.subjects}
                    </strong>{' '}
                    {counts.subjects === 1 ? 'subject' : 'subjects'},{' '}
                    <strong className="font-mono text-[#252A36] tabular-nums">
                      {counts.tasks}
                    </strong>{' '}
                    {counts.tasks === 1 ? 'task' : 'tasks'}
                  </span>
                </div>
              )}
            </div>

            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-2xl border border-[#EAE4D9] bg-[#F4F1EA] p-4 shadow-xs">
                <LiquidGlassLogo
                  logo="/logo-mark.svg"
                  theme="light"
                  background="#F4F1EA"
                  tileColor="#FFFFFF"
                  logoColor="#252A36"
                  ending="logo"
                  style={{ height: 280 }}
                  aria-label="LUMINCA Liquid Glass Brand Mark"
                />
                <div className="mt-3 flex items-center justify-between border-t border-[#E5DFD3] pt-3 text-xs text-[#5B6273]">
                  <span>Deterministic daily priority workspace</span>
                  <span className="font-mono text-[#252A36]">Local-first</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Short Product Explanation & Three Must-Have Highlights */}
        <section aria-labelledby="features-heading" className="space-y-6">
          <div className="max-w-2xl space-y-1.5">
            <h2
              id="features-heading"
              className="text-xl font-semibold tracking-tight text-[#252A36] sm:text-2xl"
            >
              Built around three focused essentials
            </h2>
            <p className="text-sm text-[#5B6273]">
              No cluttered feeds or synthetic AI scores — just subjects,
              deadlines, topic confidence, and a transparent daily study queue.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <Card
                  key={item.step}
                  className={`luminca-glass-card-interactive border ${item.surfaceClass}`}
                >
                  <CardHeader className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex size-10 items-center justify-center rounded-xl border ${item.iconClass}`}
                      >
                        <Icon className="size-4" />
                      </span>
                      <span className="font-mono text-[11px] font-medium text-[#5B6273]">
                        {item.step}
                      </span>
                    </div>
                    <CardTitle className="text-base text-[#252A36]">
                      {item.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs leading-relaxed text-[#5B6273] sm:text-sm">
                      {item.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* How LUMINCA Works */}
        <section
          id="how-luminca-works"
          aria-labelledby="how-works-heading"
          className="space-y-6 scroll-mt-20"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1.5">
              <h2
                id="how-works-heading"
                className="text-xl font-semibold tracking-tight text-[#252A36] sm:text-2xl"
              >
                How LUMINCA works
              </h2>
              <p className="text-sm text-[#5B6273]">
                Move from scattered coursework to an ordered daily session in
                four straightforward steps.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EADFA6] bg-[#FCF7DF] px-3 py-1 font-mono text-xs text-[#635116]">
              <Clock className="size-3.5" />
              <span>40% Urgency · 25% Importance · 25% Confidence · 10% Fit</span>
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((step) => (
              <div
                key={step.number}
                className="luminca-glass-card luminca-glass-card-interactive rounded-2xl border border-[#EAE4D9] p-5"
              >
                <span className="inline-flex rounded-lg border border-[#EAE4D9] bg-[#F8F6F0] px-2.5 py-1 font-mono text-xs font-semibold text-[#2E528E]">
                  Step {step.number}
                </span>
                <h3 className="mt-3 text-sm font-semibold text-[#252A36]">
                  {step.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#5B6273]">
                  {step.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Final Get Started CTA */}
        <section className="rounded-3xl border border-[#EADFA6] bg-[#FCF7DF] p-6 sm:p-8 lg:p-10">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-xl space-y-2">
              <h2 className="text-xl font-semibold tracking-tight text-[#252A36] sm:text-2xl">
                Ready to organise today&apos;s study session?
              </h2>
              <p className="text-sm text-[#5B6273]">
                Open your personal workspace directly in your browser. Start
                immediately with local storage or preview the sign-in screen.
              </p>
            </div>
            <Button
              type="button"
              data-click-sound="false"
              onClick={onGetStarted}
              className="h-11 shrink-0 rounded-xl bg-[#252A36] px-6 text-sm font-medium text-[#FAF8F4] hover:bg-[#353C4D]"
            >
              <span>Get Started</span>
              <ArrowRight className="size-4" />
            </Button>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-[#EAE4D9] bg-[#F4F1EA]/70">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-4 py-6 text-xs text-[#5B6273] sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 font-medium text-[#252A36]">
            <Compass className="size-3.5 text-[#2E528E]" />
            <span>LUMINCA · Personalised Study Planner</span>
          </div>
          <span>All subjects, tasks, and daily plans stay in your browser.</span>
        </div>
      </footer>
    </div>
  );
}
