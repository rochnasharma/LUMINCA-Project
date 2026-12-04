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
      className="luminca-celebrate-enter relative mb-5 overflow-hidden rounded-2xl border border-[#EADFA6] bg-gradient-to-r from-[#FFFDF7] via-[#FCF7DF]/90 to-[#F3F8FE]/90 p-4 shadow-[0_14px_34px_-22px_rgba(37,42,54,0.35)]"
    >
      {/* Subtle floating sparkle dots */}
      <span
        aria-hidden="true"
        className="luminca-sparkle-dot pointer-events-none absolute top-3 right-16 size-1.5 rounded-full bg-[#D99B26]"
        style={{ animationDelay: '0s' }}
      />
      <span
        aria-hidden="true"
        className="luminca-sparkle-dot pointer-events-none absolute right-28 bottom-3 size-1.5 rounded-full bg-[#5F86C2]"
        style={{ animationDelay: '0.6s' }}
      />
      <span
        aria-hidden="true"
        className="luminca-sparkle-dot pointer-events-none absolute top-4 left-12 size-1 rounded-full bg-[#3C8D63]"
        style={{ animationDelay: '1.1s' }}
      />

      <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-[#EADFA6] bg-gradient-to-br from-[#FAF2CC] to-[#FFFFFF] text-[#7A4B0F] shadow-xs">
            <AchievementIcon iconKey={badge.iconKey} className="size-5" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold tracking-wide text-[#965710] uppercase">
                <Sparkles className="size-3" />
                Achievement Unlocked
              </span>
              {category && (
                <Badge
                  variant="outline"
                  className="border-[#EADFA6] bg-[#FFFFFF]/80 px-2 py-0 text-[10px] text-[#635116]"
                >
                  {category.label}
                </Badge>
              )}
              <Badge className="border border-[#A7D3B8] bg-[#D8EBE0] px-2 py-0 font-mono text-[10px] text-[#226042] hover:bg-[#D8EBE0]">
                +{xpAwarded} XP
              </Badge>
            </div>
            <h3 className="text-sm font-semibold text-[#252A36] sm:text-base">
              {badge.name}
            </h3>
            <p className="text-xs text-[#5B6273]">{badge.description}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
          <Button
            type="button"
            size="sm"
            onClick={onViewRewards}
            className="h-8 gap-1.5 bg-[#252A36] px-3 text-xs text-[#FAF8F4] hover:bg-[#353C4D]"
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
            className="size-8 p-0 text-[#5B6273] hover:bg-[#FAF8F4] hover:text-[#252A36]"
          >
            <X className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
