import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Lock, Sparkles } from 'lucide-react';
import { AchievementIcon } from '@/components/rewards/AchievementIcon';
import { SoapBubbleButton, SoapBubbleSurface } from '@/components/soap-bubble';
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
    <SoapBubbleSurface
      interactive={0.25}
      radius={22}
      className="luminca-glass-surface rounded-[22px] p-4 sm:p-5"
    >
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-[var(--tone-info-text)]" />
            <h2 className="text-base font-semibold text-foreground sm:text-lg">
              Overall Rewards Showcase
            </h2>
          </div>
          <p className="text-xs text-muted-foreground">
            Swipe, drag, or step through all {badges.length} LUMINCA milestones
            — tap any card to inspect progress and requirements.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {badges.length > 0 ? activeIndex + 1 : 0} / {badges.length}
          </span>
          <SoapBubbleButton
            type="button"
            disabled={!canPrev}
            onClick={() => scrollByStep(-1)}
            aria-label="Previous reward cards"
            className="inline-flex size-9 items-center justify-center rounded-full border border-border bg-card/85 text-foreground disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="size-4" />
          </SoapBubbleButton>
          <SoapBubbleButton
            type="button"
            disabled={!canNext}
            onClick={() => scrollByStep(1)}
            aria-label="Next reward cards"
            className="inline-flex size-9 items-center justify-center rounded-full border border-border bg-card/85 text-foreground disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight className="size-4" />
          </SoapBubbleButton>
        </div>
      </div>

      {/* Horizontal swipe / drag / scroll-snap deck */}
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
          'luminca-no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 select-none focus:outline-none',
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
                'luminca-glass-card luminca-glass-card-interactive flex w-[84%] shrink-0 snap-start flex-col justify-between rounded-2xl border p-4 text-left transition-all duration-200 sm:w-[47%] lg:w-[31.8%]',
                badge.unlocked &&
                  'border-[var(--tone-gold-border)] bg-[var(--tone-gold-bg)]/45',
                isSelected &&
                  'ring-2 ring-[var(--ring)] ring-offset-1 ring-offset-background',
              )}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={cn(
                      'inline-flex size-10 items-center justify-center rounded-xl border',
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

                  <div className="flex flex-col items-end gap-1">
                    <Badge
                      variant="outline"
                      className={cn(
                        'font-mono text-[10px]',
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
                      <span className="text-[10px] font-medium text-muted-foreground">
                        {category.label}
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-foreground">
                    {badge.name}
                  </h3>
                  <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    {badge.description}
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-1.5 border-t border-border pt-3">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-muted-foreground">Progress</span>
                  <span className="font-mono font-medium text-foreground tabular-nums">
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

      {/* Pagination indicator dots */}
      {badges.length > 1 && (
        <div
          className="mt-3 flex flex-wrap items-center justify-center gap-1.5"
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
    </SoapBubbleSurface>
  );
}
