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
  onOpenLanding?: () => void;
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
  onOpenLanding,
  counts,
  children,
}: AppShellProps) {
  const pageRef = useRef<HTMLDivElement>(null);

  const sharedLightMaterial = useMemo(
    () =>
      resolveBubbleMaterial('light', {
        tint: 'rgba(255, 255, 255, 0.58)',
      }),
    [],
  );

  return (
    <div
      ref={pageRef}
      data-theme="light"
      className="relative min-h-screen overflow-x-clip bg-[#FAF8F4] text-[#252A36]"
    >
      {/* Subtle warm-paper ambient topographic backdrop kept strictly behind content */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-0 h-[420px] overflow-hidden opacity-45"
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
          height={420}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#FAF8F4]/65 to-[#FAF8F4]" />
      </div>

      <SoapBubbleMaterial {...sharedLightMaterial} backdrop={pageRef}>
        <div className="relative z-10 flex min-h-screen flex-col lg:flex-row">
          {/* Desktop Sidebar (1440px / >=1024px) */}
          <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-68 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-[#E7E1D6] lg:bg-[#F4F1EA]/92 lg:px-5 lg:py-7 lg:backdrop-blur-xl">
            <div className="space-y-7">
              <SoapBubbleSurface
                as="button"
                type="button"
                interactive={0.45}
                radius={16}
                tint="rgba(255, 255, 255, 0.72)"
                soapColor="rgba(107, 149, 214, 0.28)"
                onClick={() => onNavigate('dashboard')}
                className="group flex w-full items-center gap-3 px-3 py-2.5 text-left text-[#252A36] transition-colors focus-visible:outline-2 focus-visible:outline-[#6B95D6] [&>.soap-bubble-button-content]:w-full [&>.soap-bubble-button-content]:!justify-start"
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-[#B8CEF0] bg-[#D6E4F8] shadow-xs">
                  <Compass className="size-5 text-[#253D66]" />
                </div>
                <div className="min-w-0">
                  <div className="text-base font-semibold tracking-wider text-[#252A36]">
                    LUMINCA
                  </div>
                  <div className="text-xs text-[#5B6273]">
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
                          ? 'rgba(234, 231, 223, 0.85)'
                          : 'rgba(255, 255, 255, 0.42)'
                      }
                      soapColor={
                        isActive ? 'rgba(107, 149, 214, 0.38)' : 'auto'
                      }
                      iridescence={isActive ? 1.1 : 0.45}
                      oilOpacity={isActive ? 1 : 0.45}
                      reflectivity={isActive ? 1.3 : 0.95}
                      className={cn(
                        'w-full !min-h-[54px] !justify-start !px-3.5 !py-2.5 text-left transition-all duration-200 [&>.soap-bubble-button-content]:w-full [&>.soap-bubble-button-content]:!justify-start',
                        isActive
                          ? 'text-[#252A36] shadow-xs'
                          : 'text-[#5B6273] hover:text-[#252A36]',
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          'h-5 w-0.5 shrink-0 rounded-full transition-all duration-200',
                          isActive
                            ? 'scale-y-100 bg-[#3B66AD] opacity-100'
                            : 'scale-y-50 bg-transparent opacity-0',
                        )}
                      />
                      <Icon
                        className={cn(
                          'size-4 shrink-0 transition-colors duration-200',
                          isActive ? 'text-[#2E528E]' : 'text-[#737A8A]',
                        )}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">
                          {item.label}
                        </div>
                        <div className="truncate text-xs font-normal text-[#6F7685]">
                          {item.description}
                        </div>
                      </div>
                    </SoapBubbleButton>
                  );
                })}
              </nav>
            </div>

            <div className="space-y-3">
              <SoapBubbleSurface
                as="div"
                radius={16}
                tint="rgba(255, 255, 255, 0.72)"
                soapColor="rgba(107, 149, 214, 0.22)"
                oilOpacity={0.75}
                className="p-4 text-[#252A36]"
              >
                <div className="flex items-center gap-2 text-xs font-medium text-[#2E528E]">
                  <HardDrive className="size-3.5" />
                  <span>Local Browser Storage</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#5B6273]">
                  Saved directly in this browser via{' '}
                  <code className="font-mono text-[#252A36]">localStorage</code>.
                </p>
                <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-[#E5DFD3] pt-3 text-xs">
                  <div>
                    <dt className="text-[#6F7685]">Subjects</dt>
                    <dd className="font-mono font-medium text-[#252A36] tabular-nums">
                      {counts.subjects}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6F7685]">Tasks</dt>
                    <dd className="font-mono font-medium text-[#252A36] tabular-nums">
                      {counts.tasks}
                    </dd>
                  </div>
                </dl>
              </SoapBubbleSurface>

              {onOpenLanding && (
                <button
                  type="button"
                  onClick={onOpenLanding}
                  className="w-full cursor-pointer rounded-xl border border-[#E5DFD3] bg-[#FFFFFF]/70 px-3 py-2 text-xs font-medium text-[#5B6273] transition-colors duration-200 hover:border-[#D4CBB9] hover:bg-[#FFFFFF] hover:text-[#252A36]"
                >
                  Overview &amp; Sign-In Page
                </button>
              )}
            </div>
          </aside>

          {/* Tablet & Mobile Top Header (<1024px) */}
          <header className="sticky top-0 z-30 border-b border-[#E7E1D6] bg-[#F4F1EA]/92 backdrop-blur-xl lg:hidden">
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
              <SoapBubbleSurface
                as="button"
                type="button"
                interactive={0.4}
                radius={12}
                tint="rgba(255, 255, 255, 0.72)"
                onClick={() => onNavigate('dashboard')}
                className="flex items-center gap-2.5 px-2.5 py-1.5 text-left text-[#252A36]"
              >
                <div className="flex size-7 items-center justify-center rounded-lg border border-[#B8CEF0] bg-[#D6E4F8]">
                  <Compass className="size-4 text-[#253D66]" />
                </div>
                <div>
                  <span className="text-sm font-semibold tracking-wider text-[#252A36]">
                    LUMINCA
                  </span>
                  <span className="ml-2 hidden text-xs text-[#5B6273] sm:inline">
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
                          ? 'rgba(234, 231, 223, 0.85)'
                          : 'rgba(255, 255, 255, 0.45)'
                      }
                      soapColor={
                        isActive ? 'rgba(107, 149, 214, 0.36)' : 'auto'
                      }
                      iridescence={isActive ? 1.1 : 0.45}
                      oilOpacity={isActive ? 1 : 0.45}
                      className={cn(
                        '!min-h-[38px] !px-3 !py-1.5 text-xs font-medium transition-all duration-200',
                        isActive
                          ? 'text-[#252A36] shadow-xs'
                          : 'text-[#5B6273] hover:text-[#252A36]',
                      )}
                    >
                      <Icon className="size-3.5" />
                      <span>{item.shortLabel}</span>
                    </SoapBubbleButton>
                  );
                })}
              </nav>

              <div className="flex items-center gap-1.5 rounded-full border border-[#DFD8CA] bg-[#FFFFFF] px-2.5 py-1 text-[11px] text-[#5B6273] md:hidden">
                <HardDrive className="size-3 text-[#2E528E]" />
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
            className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 gap-1 border-t border-[#E7E1D6] bg-[#F4F1EA]/95 px-2 py-1.5 backdrop-blur-xl md:hidden"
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
                      ? 'rgba(234, 231, 223, 0.85)'
                      : 'rgba(255, 255, 255, 0.42)'
                  }
                  soapColor={isActive ? 'rgba(107, 149, 214, 0.36)' : 'auto'}
                  iridescence={isActive ? 1.1 : 0.4}
                  oilOpacity={isActive ? 1 : 0.4}
                  className={cn(
                    'min-w-0 !min-h-[48px] w-full !px-1 !py-1.5 text-[11px] font-medium transition-all duration-200 [&>.soap-bubble-button-content]:flex-col [&>.soap-bubble-button-content]:gap-0.5',
                    isActive ? 'text-[#252A36]' : 'text-[#6F7685]',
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
