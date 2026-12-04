import {
  Award,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Compass,
  Crown,
  Flame,
  Layers,
  Repeat,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Star,
  Sunrise,
  Trophy,
  Zap,
} from 'lucide-react';
import type { AchievementIconKey } from '@/lib/rewards';

const ICON_COMPONENTS: Record<
  AchievementIconKey,
  React.ComponentType<{ className?: string }>
> = {
  sparkles: Sparkles,
  flame: Flame,
  crown: Crown,
  'shield-check': ShieldCheck,
  award: Award,
  'book-open': BookOpen,
  compass: Compass,
  'rotate-ccw': RotateCcw,
  repeat: Repeat,
  clock: Clock,
  zap: Zap,
  trophy: Trophy,
  'calendar-check': CalendarCheck,
  'check-circle': CheckCircle2,
  sunrise: Sunrise,
  layers: Layers,
  star: Star,
};

export function AchievementIcon({
  iconKey,
  className = 'size-4',
}: {
  iconKey: AchievementIconKey;
  className?: string;
}) {
  const IconComponent = ICON_COMPONENTS[iconKey] ?? Award;
  return <IconComponent className={className} />;
}
