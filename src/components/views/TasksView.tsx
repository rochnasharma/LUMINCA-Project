import { ArrowLeft, ArrowRight, ClipboardList } from 'lucide-react';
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

interface TasksViewProps {
  onNavigate: (view: AppView) => void;
}

export function TasksView({ onNavigate }: TasksViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <Badge
            variant="outline"
            className="border-sky-400/30 bg-sky-500/10 text-xs text-sky-300"
          >
            Must-Have Group 2 · Milestone 3
          </Badge>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
            Academic Tasks &amp; Due Dates
          </h1>
          <p className="text-sm text-slate-400">
            Add assignments, quizzes, and study tasks associated with a subject,
            along with due date, estimated duration, and importance.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onNavigate('subjects')}
            className="border-slate-400/25 bg-[#0C162E] text-slate-200 hover:bg-[#16254A]"
          >
            <ArrowLeft className="size-3.5" />
            <span>Subjects</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => onNavigate('plan')}
            className="bg-[#16254A] text-slate-100 hover:bg-[#1F3466]"
          >
            <span>Next: Daily Plan</span>
            <ArrowRight className="size-3.5 text-sky-300" />
          </Button>
        </div>
      </div>

      <Card className="border-slate-400/15 bg-[#0C162E]/95">
        <CardHeader className="border-b border-slate-400/15 pb-4">
          <CardTitle className="flex items-center gap-2 text-base text-slate-100">
            <ClipboardList className="size-4 text-sky-300" />
            <span>Academic Tasks Shell</span>
          </CardTitle>
          <CardDescription className="text-xs text-slate-400">
            Task creation and editing forms will be enabled in Milestone 3.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-2">
          <div className="rounded-xl border border-dashed border-slate-400/20 bg-[#081024]/70 p-5">
            <p className="text-sm font-medium text-slate-200">
              Task Fields (Strictly Subject-Linked)
            </p>
            <ul className="mt-2 grid grid-cols-1 gap-2 text-xs text-slate-400 sm:grid-cols-2">
              <li>• Task type: Assignment, Quiz, or Study Task</li>
              <li>• Associated subject selector (direct subject link)</li>
              <li>• Due date and estimated study minutes</li>
              <li>• Importance level: Low, Medium, or High</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
