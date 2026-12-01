import type { ReactNode } from 'react';
import {
  BookOpen,
  ClipboardList,
  Compass,
  HardDrive,
  LayoutDashboard,
  ListOrdered,
} from 'lucide-react';
import { TopographicFlow } from '@/components/topographic-flow';
import { cn } from '@/lib/utils';
import type { AppView } from '@/types/study';

interface NavItem {
  id: AppView;
  label: string;
  shortLabel: string;
  description: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    shortLabel: 'Home',
    description: 'Overview & workflow',
    icon: LayoutDashboard,
  },
  {
    id: 'subjects',
    label: 'Subjects & Topics',
    shortLabel: 'Subjects',
    description: 'Topics & confidence',
    icon: BookOpen,
  },
  {
    id: 'tasks',
    label: 'Academic Tasks',
    shortLabel: 'Tasks',
    description: 'Due dates & duration',
    icon: ClipboardList,
  },
  {
    id: 'plan',
    label: 'Daily Plan',
    shortLabel: 'Plan',
    description: 'Time-capped order',
    icon: ListOrdered,
  },
];

interface AppShellProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  counts: {
    subjects: number;
    topics: number;
    tasks: number;
    allocatedMinutes: number;
  };
  children: ReactNode;
}

export function AppShell({
  activeView,
  onNavigate,
  counts,
  children,
}: AppShellProps) {
  return (
    <div className="relative min-h-screen bg-[#050A18] text-slate-100">
      {/* Subtle midnight-blue ambient topographic backdrop kept strictly behind content */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-0 h-[420px] overflow-hidden opacity-45"
      >
        <TopographicFlow
          animateEntrance={false}
          backgroundColor="#050a18"
          lineColor="#1e3a8a"
          accentColor="#38bdf8"
          lineStyle="mixed"
          density={4}
          scale={420}
          speed={0.4}
          lineWidth={1}
          opacity={0.22}
          grain={0}
          hover={0}
          height={420}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#050A18]/65 to-[#050A18]" />
      </div>

      <div className="relative z-10 flex min-h-screen flex-col lg:flex-row">
        {/* Desktop Sidebar (1440px / >=1024px) */}
        <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-68 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-slate-400/15 lg:bg-[#081024]/90 lg:px-5 lg:py-7 lg:backdrop-blur-xl">
          <div className="space-y-8">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="group flex w-full items-center gap-3 rounded-xl px-2 py-1 text-left transition-colors hover:bg-slate-800/35 focus-visible:outline-2 focus-visible:outline-sky-400"
            >
              <div className="flex size-10 items-center justify-center rounded-xl border border-sky-400/30 bg-gradient-to-br from-sky-500/20 via-blue-600/20 to-indigo-950 shadow-[0_0_24px_rgba(56,189,248,0.16)]">
                <Compass className="size-5 text-sky-300" />
              </div>
              <div>
                <div className="text-base font-semibold tracking-wider text-slate-50">
                  LUMINCA
                </div>
                <div className="text-xs text-slate-400">Study Priority Planner</div>
              </div>
            </button>

            <nav aria-label="Primary navigation" className="space-y-1.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-all',
                      isActive
                        ? 'border-sky-400/35 bg-[#122042] text-slate-50 shadow-[inset_0_1px_0_rgba(148,163,184,0.12)]'
                        : 'border-transparent text-slate-400 hover:border-slate-400/15 hover:bg-[#0D1834] hover:text-slate-200',
                    )}
                  >
                    <Icon
                      className={cn(
                        'size-4 shrink-0',
                        isActive ? 'text-sky-300' : 'text-slate-400',
                      )}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{item.label}</div>
                      <div className="truncate text-xs text-slate-400">
                        {item.description}
                      </div>
                    </div>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="rounded-xl border border-slate-400/15 bg-[#0C162E]/90 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-sky-300">
              <HardDrive className="size-3.5" />
              <span>Local Browser Storage</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Saved directly in this browser via{' '}
              <code className="font-mono text-slate-300">localStorage</code>.
            </p>
            <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-400/15 pt-3 text-xs">
              <div>
                <dt className="text-slate-400">Subjects</dt>
                <dd className="font-mono font-medium text-slate-100 tabular-nums">
                  {counts.subjects}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Tasks</dt>
                <dd className="font-mono font-medium text-slate-100 tabular-nums">
                  {counts.tasks}
                </dd>
              </div>
            </dl>
          </div>
        </aside>

        {/* Tablet & Mobile Top Header (<1024px) */}
        <header className="sticky top-0 z-30 border-b border-slate-400/15 bg-[#081024]/92 backdrop-blur-xl lg:hidden">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="flex items-center gap-2.5 text-left"
            >
              <div className="flex size-8 items-center justify-center rounded-lg border border-sky-400/30 bg-sky-500/15">
                <Compass className="size-4 text-sky-300" />
              </div>
              <div>
                <span className="text-sm font-semibold tracking-wider text-slate-50">
                  LUMINCA
                </span>
                <span className="ml-2 hidden text-xs text-slate-400 sm:inline">
                  Study Planner
                </span>
              </div>
            </button>

            {/* Tablet Horizontal Navigation (768px / md to lg) */}
            <nav
              aria-label="Tablet navigation"
              className="hidden items-center gap-1 md:flex"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                      isActive
                        ? 'border-sky-400/35 bg-[#122042] text-sky-200'
                        : 'border-transparent text-slate-400 hover:bg-[#0D1834] hover:text-slate-100',
                    )}
                  >
                    <Icon className="size-3.5" />
                    <span>{item.shortLabel}</span>
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-1.5 rounded-full border border-slate-400/15 bg-[#0C162E] px-2.5 py-1 text-[11px] text-slate-300 md:hidden">
              <HardDrive className="size-3 text-sky-300" />
              <span>Local</span>
            </div>
          </div>
        </header>

        {/* Main Workspace Container */}
        <main className="min-w-0 flex-1 pb-24 md:pb-12">
          <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 md:px-8 md:py-8 lg:px-10 lg:py-10">
            {children}
          </div>
        </main>

        {/* Mobile Bottom Tab Bar (<768px / 390px) */}
        <nav
          aria-label="Mobile navigation"
          className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-slate-400/15 bg-[#081024]/95 px-2 py-1.5 backdrop-blur-xl md:hidden"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 text-[11px] font-medium transition-colors',
                  isActive
                    ? 'bg-[#122042] text-sky-300'
                    : 'text-slate-400 hover:text-slate-200',
                )}
              >
                <Icon className="size-4" />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
