import { ArrowLeft, Clock, ListOrdered } from 'lucide-react';
import { ChromaticButton } from '@/components/chromatic-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import type { AppView } from '@/types/study';

interface DailyPlanViewProps {
  onNavigate: (view: AppView) => void;
}

export function DailyPlanView({ onNavigate }: DailyPlanViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <Badge
            variant="outline"
            className="border-sky-400/30 bg-sky-500/10 text-xs text-sky-300"
          >
            Must-Have Group 3 · Milestone 4
          </Badge>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
            Available Time &amp; Daily Plan
          </h1>
          <p className="text-sm text-slate-400">
            Enter your available study minutes to generate a prioritised daily
            study plan that never exceeds your available budget.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onNavigate('tasks')}
          className="w-fit border-slate-400/25 bg-[#0C162E] text-slate-200 hover:bg-[#16254A]"
        >
          <ArrowLeft className="size-3.5" />
          <span>Back to Tasks</span>
        </Button>
      </div>

      <Card className="border-slate-400/15 bg-[#0C162E]/95">
        <CardHeader className="border-b border-slate-400/15 pb-4">
          <CardTitle className="flex items-center gap-2 text-base text-slate-100">
            <ListOrdered className="size-4 text-sky-300" />
            <span>Daily Prioritisation Engine Shell</span>
          </CardTitle>
          <CardDescription className="text-xs text-slate-400">
            Deterministic scoring and time-capped plan generation will be
            enabled in Milestone 4.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-2">
          <div className="flex flex-col gap-4 rounded-xl border border-dashed border-slate-400/20 bg-[#081024]/70 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
                <Clock className="size-4 text-sky-300" />
                <span>Available Study Minutes &amp; Constraints</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-400">
                Prioritises tasks by deadline urgency, importance, subject topic
                confidence, and duration fit with{' '}
                <code className="font-mono text-slate-300">
                  allocated ≤ available
                </code>
                .
              </p>
            </div>
            <ChromaticButton
              type="button"
              disabled
              color="#1d4ed8"
              color2="#38bdf8"
              color3="#0ea5e9"
              borderRadius={16}
              intensity={1}
              entrance="none"
              className="h-10 min-h-[40px] px-4 text-xs font-medium"
            >
              Generate in Milestone 4
            </ChromaticButton>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
