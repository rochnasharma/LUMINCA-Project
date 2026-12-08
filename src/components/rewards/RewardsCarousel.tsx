import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Lock, Sparkles } from 'lucide-react';
import { AchievementIcon } from '@/components/rewards/AchievementIcon';
import { SoapBubbleButton } from '@/components/soap-bubble';
import { Badge } from '@/components/ui/badge';
import { REWARD_CATEGORIES, type BadgeStatus } from '@/lib/rewards';
import { cn } from '@/lib/utils';

interface RewardsCarouselProps {
  badges: BadgeStatus[];
  selectedBadgeId: string | null;
  onSelectBadge: (badge: BadgeStatus) => void;
}

export function RewardsCarousel({
  badges,
  selectedBadgeId,
  onSelectBadge,
}: RewardsCarouselProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    isDown: boolean;
    startX: number;
    startScrollLeft: number;
    didDrag: boolean;
  }>({
    isDown: false,
    startX: 0,
    startScrollLeft: 0,
    didDrag: false,
  });

  const [activeIndex, setActiveIndex] = useState(0);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(badges.length > 1);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;

    const updateScrollState = () => {
      const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
      setCanPrev(el.scrollLeft > 4);
      setCanNext(el.scrollLeft < maxScroll - 4);

      const firstCard = el.querySelector<HTMLElement>('[data-carousel-card]');
      const cardStep = firstCard ? firstCard.offsetWidth + 12 : 280;
      const estimatedIdx = Math.round(el.scrollLeft / Math.max(1, cardStep));
      setActiveIndex(
        Math.min(Math.max(0, estimatedIdx), Math.max(0, badges.length - 1)),
      );
    };

    updateScrollState();
    el.addEventListener('scroll', updateScrollState, { passive: true });
    window.addEventListener('resize', updateScrollState);
    return () => {
      el.removeEventListener('scroll', updateScrollState);
      window.removeEventListener('resize', updateScrollState);
    };
  }, [badges.length]);

  const scrollByStep = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const firstCard = el.querySelector<HTMLElement>('[data-carousel-card]');
    const cardStep = firstCard ? firstCard.offsetWidth + 12 : 300;
    el.scrollBy({
      left: direction * cardStep,
      behavior: 'smooth',
    });
  };

  const scrollToIndex = (index: number) => {
    const el = trackRef.current;
    if (!el) return;
    const cards = el.querySelectorAll<HTMLElement>('[data-carousel-card]');
    const target = cards[index];
    if (target) {
      target.scrollIntoView({
        behavior: 'smooth',
        inline: 'start',
        block: 'nearest',
      });
    }
  };

  return (
    <section
      aria-labelledby="overall-rewards-showcase-heading"
      data-rewards-showcase="isolated"
      className="relative z-[1] isolate box-border flex w-full max-w-full min-w-0 flex-col gap-4 overflow-hidden rounded-[22px] border border-[var(--prominent-border,var(--border))] bg-card p-4 text-card-foreground shadow-[var(--glass-card-shadow),inset_0_1px_0_var(--prominent-inset,var(--glass-card-inset))] sm:p-5"
    >
      {/* Layer 1: Dedicated Header & Description Flow (never overlapping carousel viewport) */}
      <header className="relative z-[2] flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex min-w-0 items-center gap-2">
            <Sparkles
              className="size-4 shrink-0 text-[var(--tone-info-text)]"
              aria-hidden="true"
            />
            <h2
              id="overall-rewards-showcase-heading"
              className="min-w-0 text-base leading-snug font-semibold text-foreground sm:text-lg"
            >
              Overall Rewards Showcase
            </h2>
          </div>
          <p className="max-w-3xl text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
            Swipe, drag, or step through all {badges.length} LUMINCA milestones
            — tap any card to inspect progress and requirements.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2 self-start">
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {badges.length > 0 ? activeIndex + 1 : 0} / {badges.length}
          </span>
          <SoapBubbleButton
            type="button"
            disabled={!canPrev}
            onClick={() => scrollByStep(-1)}
            aria-label="Previous reward cards"
            className="inline-flex size-9 items-center justify-center rounded-full border border-border bg-muted text-foreground disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="size-4" />
          </SoapBubbleButton>
          <SoapBubbleButton
            type="button"
            disabled={!canNext}
            onClick={() => scrollByStep(1)}
            aria-label="Next reward cards"
            className="inline-flex size-9 items-center justify-center rounded-full border border-border bg-muted text-foreground disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight className="size-4" />
          </SoapBubbleButton>
        </div>
      </header>

      {/* Layer 2: Clipped Carousel Viewport */}
      <div
        data-rewards-viewport="clipped"
        className="relative z-[1] w-full max-w-full min-w-0 overflow-hidden rounded-2xl"
      >
        {/* Layer 3: Horizontally scrollable milestone track */}
        <div
          ref={trackRef}
          role="region"
          aria-label="Rewards carousel"
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.key === 'ArrowRight') {
              event.preventDefault();
              scrollByStep(1);
            } else if (event.key === 'ArrowLeft') {
              event.preventDefault();
              scrollByStep(-1);
            }
          }}
          onPointerDown={(event) => {
            const el = trackRef.current;
            if (!el || event.pointerType !== 'mouse') return;
            dragStateRef.current = {
              isDown: true,
              startX: event.clientX,
              startScrollLeft: el.scrollLeft,
              didDrag: false,
            };
            setIsDragging(true);
          }}
          onPointerMove={(event) => {
            const el = trackRef.current;
            const state = dragStateRef.current;
            if (!el || !state.isDown) return;
            const delta = event.clientX - state.startX;
            if (Math.abs(delta) > 6) {
              state.didDrag = true;
            }
            el.scrollLeft = state.startScrollLeft - delta;
          }}
          onPointerUp={() => {
            dragStateRef.current.isDown = false;
            setIsDragging(false);
            window.setTimeout(() => {
              dragStateRef.current.didDrag = false;
            }, 0);
          }}
          onPointerLeave={() => {
            dragStateRef.current.isDown = false;
            setIsDragging(false);
          }}
          className={cn(
            'luminca-no-scrollbar flex w-full min-w-0 snap-x snap-mandatory items-stretch gap-3 overflow-x-auto px-0.5 py-1.5 select-none focus:outline-none',
            isDragging ? 'cursor-grabbing' : 'cursor-grab',
          )}
        >
          {badges.map((badge) => {
            const category = REWARD_CATEGORIES.find(
              (cat) => cat.id === badge.category,
            );
            const isSelected = selectedBadgeId === badge.id;

            return (
              <button
                key={badge.id}
                type="button"
                data-carousel-card
                data-click-sound={dragStateRef.current.didDrag ? 'false' : 'true'}
                onClick={() => {
                  if (dragStateRef.current.didDrag) return;
                  onSelectBadge(badge);
                }}
                className={cn(
                  'relative isolate box-border flex min-h-[192px] w-[88%] min-w-0 shrink-0 snap-start flex-col justify-between overflow-hidden rounded-2xl border p-4 text-left transition-all duration-200 sm:w-[calc((100%-0.75rem)/2)] lg:w-[calc((100%-1.5rem)/3)]',
                  badge.unlocked
                    ? 'border-[var(--tone-gold-border)] bg-[var(--surface-secondary)] shadow-xs'
                    : 'border-border bg-[var(--surface-secondary)] hover:border-[var(--glass-card-border-hover)]',
                  isSelected &&
                    'ring-2 ring-[var(--ring)] ring-inset',
                )}
              >
                <div className="min-w-0 space-y-3">
                  <div className="flex min-w-0 items-start justify-between gap-2">
                    <span
                      className={cn(
                        'inline-flex size-10 shrink-0 items-center justify-center rounded-xl border',
                        badge.unlocked
                          ? 'border-[var(--tone-gold-border)] bg-[var(--tone-gold-bg)] text-[var(--tone-gold-text)]'
                          : 'border-border bg-muted text-muted-foreground',
                      )}
                    >
                      {badge.unlocked ? (
                        <AchievementIcon
                          iconKey={badge.iconKey}
                          className="size-5"
                        />
                      ) : (
                        <Lock className="size-4" />
                      )}
                    </span>

                    <div className="flex min-w-0 flex-col items-end gap-1">
                      <Badge
                        variant="outline"
                        className={cn(
                          'max-w-full shrink-0 truncate font-mono text-[10px]',
                          badge.unlocked
                            ? 'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]'
                            : 'border-border bg-muted text-muted-foreground',
                        )}
                      >
                        {badge.unlocked
                          ? `Unlocked · +${badge.xpBonus} XP`
                          : `+${badge.xpBonus} XP`}
                      </Badge>
                      {category && (
                        <span className="max-w-full truncate text-[10px] font-medium text-muted-foreground">
                          {category.label}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="min-w-0 space-y-1">
                    <h3 className="truncate text-sm leading-snug font-semibold text-foreground">
                      {badge.name}
                    </h3>
                    <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                      {badge.description}
                    </p>
                  </div>
                </div>

                <div className="mt-4 min-w-0 space-y-1.5 border-t border-border pt-3">
                  <div className="flex min-w-0 items-center justify-between gap-2 text-[11px]">
                    <span className="shrink-0 text-muted-foreground">
                      Progress
                    </span>
                    <span className="truncate font-mono font-medium text-foreground tabular-nums">
                      {badge.progressCurrent} / {badge.progressTarget} (
                      {badge.progressPercent}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--progress-track)]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${badge.progressPercent}%`,
                        backgroundColor: badge.unlocked
                          ? 'var(--chart-2)'
                          : 'var(--chart-1)',
                      }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Pagination indicator dots */}
      {badges.length > 1 && (
        <div
          className="relative z-[2] flex flex-wrap items-center justify-center gap-1.5 pt-0.5"
          aria-label="Carousel pages"
        >
          {badges.map((badge, index) => (
            <button
              key={badge.id}
              type="button"
              onClick={() => scrollToIndex(index)}
              aria-label={`Jump to ${badge.name}`}
              className={cn(
                'h-2 rounded-full transition-all',
                activeIndex === index
                  ? 'w-5 bg-[var(--cta-bg)]'
                  : badge.unlocked
                    ? 'w-2 bg-[var(--chart-4)]/65 hover:bg-[var(--chart-4)]'
                    : 'w-2 bg-[var(--progress-track)] hover:bg-muted-foreground/50',
              )}
            />
          ))}
        </div>
      )}
    </section>
  );
}
