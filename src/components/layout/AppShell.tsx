import { type ReactNode, useMemo, useRef } from 'react';
import {
  BookOpen,
  ClipboardList,
  Compass,
  HardDrive,
  LayoutDashboard,
  ListOrdered,
} from 'lucide-react';
import {
  SoapBubbleButton,
  SoapBubbleMaterial,
  SoapBubbleSurface,
} from '@/components/soap-bubble';
import { TopographicFlow } from '@/components/topographic-flow';
import { resolveBubbleMaterial } from '@/lib/bubble-material';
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
  const pageRef = useRef<HTMLDivElement>(null);

  const sharedDarkMaterial = useMemo(
    () =>
      resolveBubbleMaterial('dark', {
        tint: 'rgba(10, 19, 40, 0.42)',
      }),
    [],
  );

  return (
    <div
      ref={pageRef}
      data-theme="dark"
      className="relative min-h-screen overflow-x-clip bg-[#050A18] text-slate-100"
    >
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

      <SoapBubbleMaterial {...sharedDarkMaterial} backdrop={pageRef}>
        <div className="relative z-10 flex min-h-screen flex-col lg:flex-row">
          {/* Desktop Sidebar (1440px / >=1024px) */}
          <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-68 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-slate-400/15 lg:bg-[#081024]/85 lg:px-5 lg:py-7 lg:backdrop-blur-xl">
            <div className="space-y-7">
              <SoapBubbleSurface
                as="button"
                type="button"
                interactive={0.45}
                radius={16}
                tint="rgba(15, 29, 61, 0.5)"
                soapColor="rgba(56, 189, 248, 0.22)"
                onClick={() => onNavigate('dashboard')}
                className="group flex w-full items-center gap-3 px-3 py-2.5 text-left text-slate-100 transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 [&>.soap-bubble-button-content]:w-full [&>.soap-bubble-button-content]:!justify-start"
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-sky-400/30 bg-gradient-to-br from-sky-500/20 via-blue-600/20 to-indigo-950 shadow-[0_0_24px_rgba(56,189,248,0.16)]">
                  <Compass className="size-5 text-sky-300" />
                </div>
                <div className="min-w-0">
                  <div className="text-base font-semibold tracking-wider text-slate-50">
                    LUMINCA
                  </div>
                  <div className="text-xs text-slate-400">
                    Study Priority Planner
                  </div>
                </div>
              </SoapBubbleSurface>

              <nav aria-label="Primary navigation" className="space-y-2">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeView === item.id;
                  return (
                    <SoapBubbleButton
                      key={item.id}
                      type="button"
                      radius={14}
                      onClick={() => onNavigate(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      tint={
                        isActive
                          ? 'rgba(37, 99, 235, 0.24)'
                          : 'rgba(8, 16, 36, 0.22)'
                      }
                      soapColor={
                        isActive ? 'rgba(56, 189, 248, 0.42)' : 'auto'
                      }
                      iridescence={isActive ? 2 : 0.7}
                      oilOpacity={isActive ? 1 : 0.45}
                      reflectivity={isActive ? 1.35 : 0.9}
                      className={cn(
                        'w-full !min-h-[54px] !justify-start !px-3.5 !py-2.5 text-left transition-all duration-200 [&>.soap-bubble-button-content]:w-full [&>.soap-bubble-button-content]:!justify-start',
                        isActive
                          ? 'text-slate-50 shadow-[0_0_24px_rgba(56,189,248,0.12)]'
                          : 'text-slate-300 hover:text-slate-100',
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          'h-5 w-0.5 shrink-0 rounded-full transition-all duration-200',
                          isActive
                            ? 'scale-y-100 bg-sky-300 opacity-100'
                            : 'scale-y-50 bg-transparent opacity-0',
                        )}
                      />
                      <Icon
                        className={cn(
                          'size-4 shrink-0 transition-colors duration-200',
                          isActive ? 'text-sky-300' : 'text-slate-400',
                        )}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">
                          {item.label}
                        </div>
                        <div className="truncate text-xs font-normal text-slate-400">
                          {item.description}
                        </div>
                      </div>
                    </SoapBubbleButton>
                  );
                })}
              </nav>
            </div>

            <SoapBubbleSurface
              as="div"
              radius={16}
              tint="rgba(12, 22, 46, 0.55)"
              soapColor="rgba(56, 189, 248, 0.16)"
              oilOpacity={0.75}
              className="p-4 text-slate-100"
            >
              <div className="flex items-center gap-2 text-xs font-medium text-sky-300">
                <HardDrive className="size-3.5" />
                <span>Local Browser Storage</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                Saved directly in this browser via{' '}
                <code className="font-mono text-slate-100">localStorage</code>.
              </p>
              <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-400/20 pt-3 text-xs">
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
            </SoapBubbleSurface>
          </aside>

          {/* Tablet & Mobile Top Header (<1024px) */}
          <header className="sticky top-0 z-30 border-b border-slate-400/15 bg-[#081024]/92 backdrop-blur-xl lg:hidden">
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
              <SoapBubbleSurface
                as="button"
                type="button"
                interactive={0.4}
                radius={12}
                tint="rgba(15, 29, 61, 0.5)"
                onClick={() => onNavigate('dashboard')}
                className="flex items-center gap-2.5 px-2.5 py-1.5 text-left text-slate-100"
              >
                <div className="flex size-7 items-center justify-center rounded-lg border border-sky-400/30 bg-sky-500/15">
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
              </SoapBubbleSurface>

              {/* Tablet Horizontal Navigation (768px / md to lg) */}
              <nav
                aria-label="Tablet navigation"
                className="hidden items-center gap-1.5 md:flex"
              >
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeView === item.id;
                  return (
                    <SoapBubbleButton
                      key={item.id}
                      type="button"
                      radius={12}
                      onClick={() => onNavigate(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      tint={
                        isActive
                          ? 'rgba(37, 99, 235, 0.24)'
                          : 'rgba(8, 16, 36, 0.25)'
                      }
                      soapColor={
                        isActive ? 'rgba(56, 189, 248, 0.4)' : 'auto'
                      }
                      iridescence={isActive ? 2 : 0.65}
                      oilOpacity={isActive ? 1 : 0.45}
                      className={cn(
                        '!min-h-[38px] !px-3 !py-1.5 text-xs font-medium transition-all duration-200',
                        isActive
                          ? 'text-sky-100 shadow-[0_0_18px_rgba(56,189,248,0.12)]'
                          : 'text-slate-300 hover:text-slate-100',
                      )}
                    >
                      <Icon className="size-3.5" />
                      <span>{item.shortLabel}</span>
                    </SoapBubbleButton>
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
            className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 gap-1 border-t border-slate-400/15 bg-[#081024]/95 px-2 py-1.5 backdrop-blur-xl md:hidden"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <SoapBubbleButton
                  key={item.id}
                  type="button"
                  radius={12}
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  tint={
                    isActive
                      ? 'rgba(37, 99, 235, 0.24)'
                      : 'rgba(8, 16, 36, 0.22)'
                  }
                  soapColor={isActive ? 'rgba(56, 189, 248, 0.38)' : 'auto'}
                  iridescence={isActive ? 2 : 0.55}
                  oilOpacity={isActive ? 1 : 0.4}
                  className={cn(
                    'min-w-0 !min-h-[48px] w-full !px-1 !py-1.5 text-[11px] font-medium transition-all duration-200 [&>.soap-bubble-button-content]:flex-col [&>.soap-bubble-button-content]:gap-0.5',
                    isActive ? 'text-sky-200' : 'text-slate-400',
                  )}
                >
                  <Icon className="size-4" />
                  <span className="truncate">{item.shortLabel}</span>
                </SoapBubbleButton>
              );
            })}
          </nav>
        </div>
      </SoapBubbleMaterial>
    </div>
  );
}
