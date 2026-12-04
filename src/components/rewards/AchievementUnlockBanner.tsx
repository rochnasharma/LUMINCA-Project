import { ArrowRight, Sparkles, X } from 'lucide-react';
import { AchievementIcon } from '@/components/rewards/AchievementIcon';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { REWARD_CATEGORIES, type AchievementDefinition } from '@/lib/rewards';

interface AchievementUnlockBannerProps {
  badge: AchievementDefinition;
  xpAwarded: number;
  onViewRewards: () => void;
  onDismiss: () => void;
}

export function AchievementUnlockBanner({
  badge,
  xpAwarded,
  onViewRewards,
  onDismiss,
}: AchievementUnlockBannerProps) {
  const category = REWARD_CATEGORIES.find((cat) => cat.id === badge.category);

  return (
    <div
      role="status"
      aria-live="polite"
      className="luminca-celebrate-enter luminca-banner-surface relative mb-5 overflow-hidden rounded-2xl p-4"
    >
      <span
        aria-hidden="true"
        className="luminca-sparkle-dot pointer-events-none absolute top-3 right-16 size-1.5 rounded-full bg-[var(--chart-4)]"
        style={{ animationDelay: '0s' }}
      />
      <span
        aria-hidden="true"
        className="luminca-sparkle-dot pointer-events-none absolute right-28 bottom-3 size-1.5 rounded-full bg-[var(--chart-1)]"
        style={{ animationDelay: '0.6s' }}
      />
      <span
        aria-hidden="true"
        className="luminca-sparkle-dot pointer-events-none absolute top-4 left-12 size-1 rounded-full bg-[var(--chart-2)]"
        style={{ animationDelay: '1.1s' }}
      />

      <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-[var(--tone-gold-border)] bg-[var(--tone-gold-bg)] text-[var(--tone-gold-text)] shadow-xs">
            <AchievementIcon iconKey={badge.iconKey} className="size-5" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold tracking-wide text-[var(--tone-gold-text)] uppercase">
                <Sparkles className="size-3" />
                Achievement Unlocked
              </span>
              {category && (
                <Badge
                  variant="outline"
                  className="border-[var(--tone-gold-border)] bg-card/70 px-2 py-0 text-[10px] text-[var(--tone-gold-text)]"
                >
                  {category.label}
                </Badge>
              )}
              <Badge className="border border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] px-2 py-0 font-mono text-[10px] text-[var(--tone-success-text)] hover:bg-[var(--tone-success-bg)]">
                +{xpAwarded} XP
              </Badge>
            </div>
            <h3 className="text-sm font-semibold text-foreground sm:text-base">
              {badge.name}
            </h3>
            <p className="text-xs text-muted-foreground">{badge.description}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
          <Button
            type="button"
            size="sm"
            onClick={onViewRewards}
            className="h-8 gap-1.5 bg-[var(--cta-bg)] px-3 text-xs text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
          >
            <span>View in Rewards</span>
            <ArrowRight className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onDismiss}
            aria-label="Dismiss achievement banner"
            className="size-8 p-0 text-muted-foreground hover:bg-card/80 hover:text-foreground"
          >
            <X className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
