import { ArrowLeft, ArrowRight, BookOpen } from 'lucide-react';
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

interface SubjectsViewProps {
  onNavigate: (view: AppView) => void;
}

export function SubjectsView({ onNavigate }: SubjectsViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <Badge
            variant="outline"
            className="border-sky-400/30 bg-sky-500/10 text-xs text-sky-300"
          >
            Must-Have Group 1 · Milestone 2
          </Badge>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
            Subjects, Topics &amp; Confidence
          </h1>
          <p className="text-sm text-slate-400">
            Add and edit subjects, list topics under each subject, and assign
            Low, Medium, or High confidence to surface weak areas.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onNavigate('dashboard')}
            className="border-slate-400/25 bg-[#0C162E] text-slate-200 hover:bg-[#16254A]"
          >
            <ArrowLeft className="size-3.5" />
            <span>Dashboard</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => onNavigate('tasks')}
            className="bg-[#16254A] text-slate-100 hover:bg-[#1F3466]"
          >
            <span>Next: Tasks</span>
            <ArrowRight className="size-3.5 text-sky-300" />
          </Button>
        </div>
      </div>

      <Card className="border-slate-400/15 bg-[#0C162E]/95">
        <CardHeader className="border-b border-slate-400/15 pb-4">
          <CardTitle className="flex items-center gap-2 text-base text-slate-100">
            <BookOpen className="size-4 text-sky-300" />
            <span>Subjects Workspace Shell</span>
          </CardTitle>
          <CardDescription className="text-xs text-slate-400">
            Interactive subject &amp; topic confidence forms will be enabled in
            Milestone 2.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-2">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-dashed border-slate-400/20 bg-[#081024]/70 p-5">
              <p className="text-sm font-medium text-slate-200">
                Subject Management
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Create new subjects and edit subject names directly in browser{' '}
                <code className="font-mono text-slate-300">localStorage</code>.
              </p>
            </div>
            <div className="rounded-xl border border-dashed border-slate-400/20 bg-[#081024]/70 p-5">
              <p className="text-sm font-medium text-slate-200">
                Topic Confidence Matrix
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Add topics nested under any subject and mark each topic as Low,
                Medium, or High confidence.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
