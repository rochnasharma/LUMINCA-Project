import { type FormEvent, useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  BarChart3,
  BookOpen,
  Calculator,
  Check,
  GraduationCap,
  Info,
  Pencil,
  Plus,
  Settings2,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  computeCumulativeCgpa,
  computePercentage,
  computeSemesterGpa,
  computeTargetCgpaAnalysis,
  convertPercentageWithConfiguredRule,
  DEFAULT_10_POINT_SCALE,
  PRESET_4_POINT_ENTRIES,
  resolveGradeFromPercentage,
  resolvePointsFromGradeLabel,
} from '@/lib/cgpa';
import { cn } from '@/lib/utils';
import type {
  AcademicPreferencesRecord,
  AcademicSemesterRecord,
  AcademicSubjectRecord,
  AcademicSubjectType,
  AppView,
  GradingScaleRecord,
  SubjectGradeEntryMode,
} from '@/types/study';

interface AcademicPerformanceViewProps {
  semesters: AcademicSemesterRecord[];
  academicSubjects: AcademicSubjectRecord[];
  gradingScales: GradingScaleRecord[];
  academicPrefs: AcademicPreferencesRecord;
  onUpdateSemesters: (
    next: AcademicSemesterRecord[],
    removedId?: string,
  ) => void;
  onUpdateAcademicSubjects: (
    next: AcademicSubjectRecord[],
    removedId?: string,
  ) => void;
  onUpdateGradingScales: (next: GradingScaleRecord[]) => void;
  onUpdateAcademicPrefs: (next: AcademicPreferencesRecord) => void;
  onNavigate: (view: AppView) => void;
}

const SUBJECT_TYPES: readonly AcademicSubjectType[] = [
  'Theory',
  'Practical',
  'Lab',
  'Project',
  'Other',
];

function makeUuid(): string {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
  ) {
    return globalThis.crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function AcademicPerformanceView({
  semesters,
  academicSubjects,
  gradingScales,
  academicPrefs,
  onUpdateSemesters,
  onUpdateAcademicSubjects,
  onUpdateGradingScales,
  onUpdateAcademicPrefs,
  onNavigate,
}: AcademicPerformanceViewProps) {
  const activeScale: GradingScaleRecord = useMemo(() => {
    if (gradingScales.length === 0) return DEFAULT_10_POINT_SCALE;
    if (academicPrefs.activeScaleId) {
      const match = gradingScales.find(
        (s) => s.id === academicPrefs.activeScaleId,
      );
      if (match) return match;
    }
    return (
      gradingScales.find((s) => s.isDefault) ??
      gradingScales[0] ??
      DEFAULT_10_POINT_SCALE
    );
  }, [gradingScales, academicPrefs.activeScaleId]);

  const orderedSemesters = useMemo(
    () => [...semesters].sort((a, b) => a.termOrder - b.termOrder),
    [semesters],
  );

  const [selectedSemesterId, setSelectedSemesterId] = useState<string>(
    () => orderedSemesters[0]?.id ?? '',
  );

  const currentSemester = useMemo(() => {
    if (selectedSemesterId) {
      const found = orderedSemesters.find((s) => s.id === selectedSemesterId);
      if (found) return found;
    }
    return orderedSemesters[0] ?? null;
  }, [orderedSemesters, selectedSemesterId]);

  // Semester form state
  const [newSemesterName, setNewSemesterName] = useState('');
  const [editingSemesterId, setEditingSemesterId] = useState<string | null>(
    null,
  );
  const [editingSemesterName, setEditingSemesterName] = useState('');
  const [editingSemesterNotes, setEditingSemesterNotes] = useState('');

  // Subject form state
  const [subjFormOpen, setSubjFormOpen] = useState(true);
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [subjName, setSubjName] = useState('');
  const [subjCode, setSubjCode] = useState('');
  const [subjCredits, setSubjCredits] = useState('4');
  const [subjType, setSubjType] = useState<AcademicSubjectType>('Theory');
  const [entryMode, setEntryMode] = useState<SubjectGradeEntryMode>('scale');
  const [subjGradeLabel, setSubjGradeLabel] = useState(
    () => activeScale.entries[0]?.label ?? '',
  );
  const [subjGradePoints, setSubjGradePoints] = useState(
    () => String(activeScale.entries[0]?.points ?? 10),
  );
  const [subjMarksObtained, setSubjMarksObtained] = useState('');
  const [subjMaxMarks, setSubjMaxMarks] = useState('100');
  const [subjIsGraded, setSubjIsGraded] = useState(true);
  const [subjIncludeInGpa, setSubjIncludeInGpa] = useState(true);
  const [subjError, setSubjError] = useState<string | null>(null);

  // Target CGPA & projection controls
  const [targetInput, setTargetInput] = useState(() =>
    academicPrefs.targetCgpa !== null ? String(academicPrefs.targetCgpa) : '',
  );
  const [plannedCreditsInput, setPlannedCreditsInput] = useState('20');

  // Percentage Calculator state
  const [calcMarks, setCalcMarks] = useState('');
  const [calcMaxMarks, setCalcMaxMarks] = useState('100');

  // Grading Scale editor state
  const [scaleEditorOpen, setScaleEditorOpen] = useState(false);
  const [scaleDraft, setScaleDraft] = useState<GradingScaleRecord>(activeScale);
  const [scaleError, setScaleError] = useState<string | null>(null);

  // Chart highlight
  const [hoveredSemId, setHoveredSemId] = useState<string | null>(null);

  // Computed analytics
  const cgpaSummary = useMemo(
    () => computeCumulativeCgpa(orderedSemesters, academicSubjects),
    [orderedSemesters, academicSubjects],
  );

  const currentSemSummary = useMemo(
    () =>
      currentSemester
        ? computeSemesterGpa(currentSemester, academicSubjects)
        : null,
    [currentSemester, academicSubjects],
  );

  const currentSemSubjects = useMemo(
    () =>
      currentSemester
        ? academicSubjects.filter((s) => s.semesterId === currentSemester.id)
        : [],
    [currentSemester, academicSubjects],
  );

  const targetAnalysis = useMemo(
    () =>
      computeTargetCgpaAnalysis({
        summary: cgpaSummary,
        targetCgpa: academicPrefs.targetCgpa,
        plannedNextCredits: Number(plannedCreditsInput) || 20,
        maxGpa: activeScale.maxGpa,
      }),
    [
      cgpaSummary,
      academicPrefs.targetCgpa,
      plannedCreditsInput,
      activeScale.maxGpa,
    ],
  );

  const calcPct = useMemo(
    () =>
      computePercentage(
        calcMarks.trim() === '' ? null : Number(calcMarks),
        calcMaxMarks.trim() === '' ? null : Number(calcMaxMarks),
      ),
    [calcMarks, calcMaxMarks],
  );

  const calcConvertedRule = useMemo(
    () => convertPercentageWithConfiguredRule(calcPct, activeScale),
    [calcPct, activeScale],
  );

  function handleAddSemester(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const defaultNum = orderedSemesters.length + 1;
    const name = newSemesterName.trim() || `Semester ${defaultNum}`;
    const nextOrder =
      orderedSemesters.length > 0
        ? Math.max(...orderedSemesters.map((s) => s.termOrder)) + 1
        : 1;
    const created: AcademicSemesterRecord = {
      id: makeUuid(),
      name,
      termOrder: nextOrder,
      isCompleted: false,
      includeInCgpa: true,
      notes: '',
      createdAt: new Date().toISOString(),
    };
    onUpdateSemesters([...orderedSemesters, created]);
    setSelectedSemesterId(created.id);
    setNewSemesterName('');
  }

  function handleSaveSemesterRename(semId: string) {
    const clean = editingSemesterName.trim();
    if (!clean) return;
    onUpdateSemesters(
      orderedSemesters.map((s) =>
        s.id === semId
          ? { ...s, name: clean, notes: editingSemesterNotes.trim() }
          : s,
      ),
    );
    setEditingSemesterId(null);
  }

  function handleDeleteSemester(semId: string) {
    const remainingSemesters = orderedSemesters.filter((s) => s.id !== semId);
    onUpdateSemesters(remainingSemesters, semId);
    // Cascade delete local state for removed semester's subjects
    const remainingSubjects = academicSubjects.filter(
      (subj) => subj.semesterId !== semId,
    );
    if (remainingSubjects.length !== academicSubjects.length) {
      onUpdateAcademicSubjects(remainingSubjects);
    }
    if (selectedSemesterId === semId) {
      setSelectedSemesterId(remainingSemesters[0]?.id ?? '');
    }
  }

  function resetSubjectForm() {
    setEditingSubjectId(null);
    setSubjName('');
    setSubjCode('');
    setSubjCredits('4');
    setSubjType('Theory');
    setSubjGradeLabel(activeScale.entries[0]?.label ?? '');
    setSubjGradePoints(String(activeScale.entries[0]?.points ?? 10));
    setSubjMarksObtained('');
    setSubjMaxMarks('100');
    setSubjIsGraded(true);
    setSubjIncludeInGpa(true);
    setSubjError(null);
  }

  function startEditSubject(subj: AcademicSubjectRecord) {
    setEditingSubjectId(subj.id);
    setSubjName(subj.name);
    setSubjCode(subj.code ?? '');
    setSubjCredits(String(subj.credits));
    setSubjType(subj.subjectType);
    setSubjGradeLabel(subj.gradeLabel);
    setSubjGradePoints(
      subj.gradePoints !== null ? String(subj.gradePoints) : '',
    );
    setSubjMarksObtained(
      subj.marksObtained !== null && subj.marksObtained !== undefined
        ? String(subj.marksObtained)
        : '',
    );
    setSubjMaxMarks(
      subj.maxMarks !== null && subj.maxMarks !== undefined
        ? String(subj.maxMarks)
        : '100',
    );
    setSubjIsGraded(subj.isGraded);
    setSubjIncludeInGpa(subj.includeInGpa);
    setEntryMode(
      subj.marksObtained !== null && subj.marksObtained !== undefined
        ? 'marks'
        : 'points',
    );
    setSubjError(null);
    setSubjFormOpen(true);
  }

  function handleSaveSubject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!currentSemester) {
      setSubjError('Add or select a semester first.');
      return;
    }
    const cleanName = subjName.trim();
    if (!cleanName) {
      setSubjError('Subject name is required.');
      return;
    }
    const parsedCredits = Number(subjCredits);
    if (!Number.isFinite(parsedCredits) || parsedCredits < 0) {
      setSubjError('Credits must be 0 or a positive number.');
      return;
    }

    let resolvedLabel = subjGradeLabel.trim();
    let resolvedPoints: number | null = null;
    let resolvedMarks: number | null = null;
    let resolvedMaxMarks: number | null = null;

    if (subjIsGraded) {
      if (entryMode === 'scale') {
        const matched = resolvePointsFromGradeLabel(
          subjGradeLabel,
          activeScale,
        );
        if (!matched) {
          setSubjError('Select a grade from your configured grading scale.');
          return;
        }
        resolvedLabel = matched.label;
        resolvedPoints = matched.points;
      } else if (entryMode === 'points') {
        const gp = Number(subjGradePoints);
        if (
          subjGradePoints.trim() === '' ||
          !Number.isFinite(gp) ||
          gp < 0 ||
          gp > activeScale.maxGpa
        ) {
          setSubjError(
            `Grade points must be between 0 and ${activeScale.maxGpa}.`,
          );
          return;
        }
        resolvedPoints = gp;
        if (!resolvedLabel) resolvedLabel = `${gp}`;
      } else {
        const m = Number(subjMarksObtained);
        const maxM = Number(subjMaxMarks);
        const pct = computePercentage(m, maxM);
        if (pct === null || m > maxM) {
          setSubjError(
            'Enter valid marks obtained and maximum marks (marks <= max marks).',
          );
          return;
        }
        resolvedMarks = m;
        resolvedMaxMarks = maxM;
        const matched = resolveGradeFromPercentage(pct, activeScale);
        if (matched) {
          resolvedLabel = matched.label;
          resolvedPoints = matched.points;
        }
      }
    }

    if (editingSubjectId) {
      const next = academicSubjects.map((item) =>
        item.id === editingSubjectId
          ? {
              ...item,
              name: cleanName,
              code: subjCode.trim(),
              credits: parsedCredits,
              marksObtained: resolvedMarks,
              maxMarks: resolvedMaxMarks,
              gradeLabel: resolvedLabel,
              gradePoints: resolvedPoints,
              subjectType: subjType,
              isGraded: subjIsGraded,
              includeInGpa: subjIncludeInGpa,
            }
          : item,
      );
      onUpdateAcademicSubjects(next);
      resetSubjectForm();
      return;
    }

    const created: AcademicSubjectRecord = {
      id: makeUuid(),
      semesterId: currentSemester.id,
      name: cleanName,
      code: subjCode.trim(),
      credits: parsedCredits,
      marksObtained: resolvedMarks,
      maxMarks: resolvedMaxMarks,
      gradeLabel: resolvedLabel,
      gradePoints: resolvedPoints,
      subjectType: subjType,
      isGraded: subjIsGraded,
      includeInGpa: subjIncludeInGpa,
      createdAt: new Date().toISOString(),
    };
    onUpdateAcademicSubjects([...academicSubjects, created]);
    resetSubjectForm();
  }

  function handleSaveTargetCgpa(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = targetInput.trim();
    if (trimmed === '') {
      onUpdateAcademicPrefs({ ...academicPrefs, targetCgpa: null });
      return;
    }
    const val = Number(trimmed);
    if (!Number.isFinite(val) || val < 0 || val > activeScale.maxGpa) return;
    onUpdateAcademicPrefs({ ...academicPrefs, targetCgpa: val });
  }

  function handleOpenScaleEditor() {
    setScaleDraft({
      ...activeScale,
      id:
        activeScale.id === DEFAULT_10_POINT_SCALE.id
          ? makeUuid()
          : activeScale.id,
      entries: activeScale.entries.map((e) => ({ ...e })),
    });
    setScaleError(null);
    setScaleEditorOpen(true);
  }

  function handleSaveScale(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!scaleDraft.name.trim()) {
      setScaleError('Scale name is required.');
      return;
    }
    if (!Number.isFinite(scaleDraft.maxGpa) || scaleDraft.maxGpa <= 0) {
      setScaleError('Maximum GPA scale must be greater than 0.');
      return;
    }
    const cleanEntries = scaleDraft.entries
      .map((e) => ({
        label: e.label.trim(),
        points: Number(e.points),
        minPercentage: Number(e.minPercentage),
      }))
      .filter(
        (e) =>
          e.label.length > 0 &&
          Number.isFinite(e.points) &&
          Number.isFinite(e.minPercentage),
      );
    if (cleanEntries.length === 0) {
      setScaleError('Include at least one grade level entry.');
      return;
    }

    const updatedScale: GradingScaleRecord = {
      ...scaleDraft,
      name: scaleDraft.name.trim(),
      entries: cleanEntries,
      isDefault: true,
    };

    const exists = gradingScales.some((s) => s.id === updatedScale.id);
    const nextScales = exists
      ? gradingScales.map((s) =>
          s.id === updatedScale.id ? updatedScale : { ...s, isDefault: false },
        )
      : [
          ...gradingScales.map((s) => ({ ...s, isDefault: false })),
          updatedScale,
        ];
    onUpdateGradingScales(nextScales);
    onUpdateAcademicPrefs({
      ...academicPrefs,
      activeScaleId: updatedScale.id,
    });
    setScaleEditorOpen(false);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <Badge
            variant="outline"
            className="border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-xs text-[var(--tone-info-text)]"
          >
            Academic Performance · Weighted GPA &amp; CGPA
          </Badge>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            CGPA &amp; Grade Tracker
          </h1>
          <p className="text-sm text-muted-foreground">
            Track semester GPAs, cumulative credit-weighted CGPA, custom grading
            systems, and percentage calculations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleOpenScaleEditor}
            className="h-9 gap-1.5 border-border bg-card px-3.5 text-xs text-foreground hover:bg-muted"
          >
            <Settings2 className="size-3.5" />
            <span>Grading System ({activeScale.maxGpa}-pt)</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onNavigate('exams')}
            className="h-9 text-xs"
          >
            <GraduationCap className="size-3.5" />
            <span>Exam Countdown</span>
          </Button>
        </div>
      </div>

      {/* Custom Grading System Editor Drawer/Card */}
      {scaleEditorOpen && (
        <Card className="luminca-glass-card luminca-reveal border-[var(--tone-info-border)]">
          <CardHeader className="border-b border-border pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-base text-foreground">
                  <Settings2 className="size-4 text-[var(--tone-info-text)]" />
                  <span>Configurable Grading System</span>
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  Customize grade labels, grade points, max GPA scale, minimum
                  passing marks, and optional institution percentage conversion.
                </CardDescription>
              </div>
              <div className="flex gap-1.5">
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() =>
                    setScaleDraft({
                      ...scaleDraft,
                      name: 'Editable 10-Point Scale',
                      maxGpa: 10,
                      passingMarks: 40,
                      entries: DEFAULT_10_POINT_SCALE.entries.map((e) => ({
                        ...e,
                      })),
                    })
                  }
                  className="h-7 text-[11px]"
                >
                  10-Point Preset
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() =>
                    setScaleDraft({
                      ...scaleDraft,
                      name: 'Editable 4.0 Scale',
                      maxGpa: 4,
                      passingMarks: 60,
                      entries: PRESET_4_POINT_ENTRIES.map((e) => ({ ...e })),
                    })
                  }
                  className="h-7 text-[11px]"
                >
                  4.0-Point Preset
                </Button>
              </div>
            </div>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSaveScale} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <div className="space-y-1 sm:col-span-2">
                  <label className="block text-xs font-medium text-foreground">
                    Scale Name
                  </label>
                  <input
                    type="text"
                    value={scaleDraft.name}
                    onChange={(e) =>
                      setScaleDraft({ ...scaleDraft, name: e.target.value })
                    }
                    className="luminca-input h-9 w-full rounded-lg px-3 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-foreground">
                    Max GPA Scale
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="1"
                    value={scaleDraft.maxGpa}
                    onChange={(e) =>
                      setScaleDraft({
                        ...scaleDraft,
                        maxGpa: Number(e.target.value),
                      })
                    }
                    className="luminca-input h-9 w-full rounded-lg px-3 font-mono text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-foreground">
                    Min Passing Marks (%)
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    max="100"
                    value={scaleDraft.passingMarks}
                    onChange={(e) =>
                      setScaleDraft({
                        ...scaleDraft,
                        passingMarks: Number(e.target.value),
                      })
                    }
                    className="luminca-input h-9 w-full rounded-lg px-3 font-mono text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-foreground">
                    % Rule Divisor (optional)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={scaleDraft.percentageDivisor ?? ''}
                    onChange={(e) =>
                      setScaleDraft({
                        ...scaleDraft,
                        percentageDivisor:
                          e.target.value.trim() === ''
                            ? null
                            : Number(e.target.value),
                      })
                    }
                    placeholder="e.g. 9.5 or 10"
                    className="luminca-input h-9 w-full rounded-lg px-3 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground">
                    Grade Labels, Grade Points &amp; Min % Boundaries
                  </span>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() =>
                      setScaleDraft({
                        ...scaleDraft,
                        entries: [
                          ...scaleDraft.entries,
                          { label: '', points: 0, minPercentage: 0 },
                        ],
                      })
                    }
                    className="h-7 text-[11px]"
                  >
                    <Plus className="size-3" />
                    <span>Add Row</span>
                  </Button>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {scaleDraft.entries.map((entry, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-1.5 rounded-lg border border-border bg-muted/65 p-2"
                    >
                      <input
                        type="text"
                        aria-label={`Grade label row ${idx + 1}`}
                        value={entry.label}
                        onChange={(e) => {
                          const next = [...scaleDraft.entries];
                          next[idx] = { ...entry, label: e.target.value };
                          setScaleDraft({ ...scaleDraft, entries: next });
                        }}
                        placeholder="Label"
                        className="luminca-input h-8 w-14 rounded px-2 text-center text-xs font-semibold"
                      />
                      <input
                        type="number"
                        step="0.1"
                        aria-label={`Grade points row ${idx + 1}`}
                        value={entry.points}
                        onChange={(e) => {
                          const next = [...scaleDraft.entries];
                          next[idx] = {
                            ...entry,
                            points: Number(e.target.value),
                          };
                          setScaleDraft({ ...scaleDraft, entries: next });
                        }}
                        placeholder="Pts"
                        className="luminca-input h-8 w-16 rounded px-2 font-mono text-xs"
                      />
                      <input
                        type="number"
                        step="1"
                        aria-label={`Min percentage row ${idx + 1}`}
                        value={entry.minPercentage}
                        onChange={(e) => {
                          const next = [...scaleDraft.entries];
                          next[idx] = {
                            ...entry,
                            minPercentage: Number(e.target.value),
                          };
                          setScaleDraft({ ...scaleDraft, entries: next });
                        }}
                        placeholder="Min%"
                        className="luminca-input h-8 w-16 rounded px-2 font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setScaleDraft({
                            ...scaleDraft,
                            entries: scaleDraft.entries.filter(
                              (_, i) => i !== idx,
                            ),
                          })
                        }
                        aria-label="Remove grade row"
                        className="rounded p-1 text-[var(--tone-danger-text)] hover:bg-[var(--tone-danger-bg)]"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {scaleError && (
                <p className="text-xs text-[var(--tone-danger-text)]">
                  {scaleError}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setScaleEditorOpen(false)}
                  className="h-9 text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  className="h-9 bg-[var(--cta-bg)] px-4 text-xs text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                >
                  Save Grading Scale
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Prominent CGPA Overview Card + KPI Stats */}
      <Card className="luminca-hero-surface border-[var(--tone-info-border)]">
        <CardContent className="space-y-5 px-5 py-5 sm:px-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant="outline"
                  className="border-[var(--tone-gold-border)] bg-[var(--tone-gold-bg)] text-[11px] font-medium text-[var(--tone-gold-text)]"
                >
                  <Award className="mr-1 size-3" />
                  Cumulative CGPA
                </Badge>
                <span className="text-xs text-muted-foreground">
                  Credit-weighted across included semesters ({activeScale.name})
                </span>
              </div>
              <div className="flex items-baseline gap-2.5">
                <span className="font-mono text-4xl font-bold tracking-tight text-foreground tabular-nums">
                  {cgpaSummary.cgpa !== null
                    ? cgpaSummary.cgpa.toFixed(2)
                    : '—'}
                </span>
                <span className="font-mono text-sm text-muted-foreground">
                  / {activeScale.maxGpa}
                </span>
              </div>
              {targetAnalysis.targetCgpa !== null && (
                <p className="text-xs text-foreground">
                  {targetAnalysis.difference === null
                    ? `Personal Target: ${targetAnalysis.targetCgpa.toFixed(2)} (add graded subjects to track gap)`
                    : targetAnalysis.difference <= 0
                      ? `Target achieved (${Math.abs(targetAnalysis.difference).toFixed(2)} above ${targetAnalysis.targetCgpa.toFixed(2)})`
                      : `${targetAnalysis.difference.toFixed(2)} below your ${targetAnalysis.targetCgpa.toFixed(2)} target`}
                </p>
              )}
            </div>

            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-border bg-card/85 px-4 py-3">
                <dt className="text-[11px] text-muted-foreground">
                  Completed Credits
                </dt>
                <dd className="mt-0.5 font-mono text-lg font-semibold text-foreground tabular-nums">
                  {cgpaSummary.totalCompletedCredits}
                </dd>
              </div>
              <div className="rounded-xl border border-border bg-card/85 px-4 py-3">
                <dt className="text-[11px] text-muted-foreground">
                  Completed Semesters
                </dt>
                <dd className="mt-0.5 font-mono text-lg font-semibold text-foreground tabular-nums">
                  {cgpaSummary.completedSemestersCount}
                </dd>
              </div>
              <div className="rounded-xl border border-border bg-card/85 px-4 py-3">
                <dt className="text-[11px] text-muted-foreground">
                  Highest GPA
                </dt>
                <dd className="mt-0.5 font-mono text-lg font-semibold text-foreground tabular-nums">
                  {cgpaSummary.highestSemesterGpa !== null
                    ? cgpaSummary.highestSemesterGpa.toFixed(2)
                    : '—'}
                </dd>
              </div>
              <div className="rounded-xl border border-border bg-card/85 px-4 py-3">
                <dt className="text-[11px] text-muted-foreground">
                  Latest GPA
                </dt>
                <dd className="mt-0.5 font-mono text-lg font-semibold text-foreground tabular-nums">
                  {cgpaSummary.latestSemesterGpa !== null
                    ? cgpaSummary.latestSemesterGpa.toFixed(2)
                    : '—'}
                </dd>
              </div>
            </dl>
          </div>
        </CardContent>
      </Card>

      {/* Visual Chart + Target Goal + Percentage Calculator */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Semester-Wise GPA Bar Chart */}
        <Card className="luminca-glass-card lg:col-span-6">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2 text-base text-foreground">
              <BarChart3 className="size-4 text-[var(--tone-info-text)]" />
              <span>Semester-Wise GPA Performance</span>
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Actual recorded GPA history per semester against your{' '}
              {activeScale.maxGpa}-point scale.
            </CardDescription>
          </CardHeader>

          <CardContent className="pt-4">
            {cgpaSummary.semesterHistory.every((s) => s.gpa === null) ? (
              <div className="rounded-xl border border-dashed border-border bg-muted px-5 py-8 text-center text-xs text-muted-foreground">
                Add a semester and grade at least one subject to plot your GPA
                progression chart.
              </div>
            ) : (
              <div className="space-y-3 rounded-xl border border-border bg-muted/75 p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Click or hover a semester bar</span>
                  <span className="font-mono text-foreground">
                    {(() => {
                      const pt = cgpaSummary.semesterHistory.find(
                        (s) => s.semesterId === hoveredSemId,
                      );
                      return pt && pt.gpa !== null
                        ? `${pt.semesterName}: ${pt.gpa.toFixed(2)} GPA (${pt.totalCredits} cr)`
                        : `Weighted Total: ${cgpaSummary.totalWeightedPoints} pts`;
                    })()}
                  </span>
                </div>

                <div className="luminca-no-scrollbar flex h-44 items-end gap-2 overflow-x-auto pt-3">
                  {cgpaSummary.semesterHistory.map((sem) => {
                    const heightPct =
                      sem.gpa !== null
                        ? Math.max(
                            8,
                            Math.round((sem.gpa / activeScale.maxGpa) * 100),
                          )
                        : 4;
                    const active = hoveredSemId === sem.semesterId;
                    return (
                      <button
                        key={sem.semesterId}
                        type="button"
                        onMouseEnter={() => setHoveredSemId(sem.semesterId)}
                        onFocus={() => setHoveredSemId(sem.semesterId)}
                        onClick={() => {
                          setHoveredSemId(sem.semesterId);
                          setSelectedSemesterId(sem.semesterId);
                        }}
                        className="group flex h-full min-w-[54px] flex-1 cursor-pointer flex-col items-center justify-end gap-1.5"
                      >
                        <span className="font-mono text-[10px] text-foreground tabular-nums">
                          {sem.gpa !== null ? sem.gpa.toFixed(2) : '—'}
                        </span>
                        <div className="flex w-full flex-1 items-end justify-center px-1">
                          <div
                            className={cn(
                              'w-full max-w-[38px] rounded-t-lg transition-all duration-200',
                              sem.gpa === null
                                ? 'bg-[var(--progress-track)]'
                                : active
                                  ? 'bg-[var(--cta-bg)]'
                                  : 'bg-[var(--chart-1)]',
                            )}
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                        <span className="max-w-[64px] truncate text-[11px] font-medium text-muted-foreground">
                          {sem.semesterName}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Personal Academic Target & Estimate */}
        <Card className="luminca-glass-card lg:col-span-3">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2 text-base text-foreground">
              <Target className="size-4 text-[var(--tone-gold-text)]" />
              <span>Target CGPA</span>
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Compare current CGPA against your personal goal.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-3 pt-4">
            <form onSubmit={handleSaveTargetCgpa} className="space-y-2.5">
              <div className="space-y-1">
                <label
                  htmlFor="target-cgpa-input"
                  className="block text-xs font-medium text-foreground"
                >
                  Personal Target CGPA (0–{activeScale.maxGpa})
                </label>
                <div className="flex gap-1.5">
                  <input
                    id="target-cgpa-input"
                    type="number"
                    step="0.01"
                    min="0"
                    max={activeScale.maxGpa}
                    value={targetInput}
                    onChange={(e) => setTargetInput(e.target.value)}
                    placeholder="e.g. 9.0"
                    className="luminca-input h-9 flex-1 rounded-lg px-3 font-mono text-xs"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    className="h-9 bg-[var(--cta-bg)] px-3 text-xs text-[var(--cta-fg)]"
                  >
                    Set
                  </Button>
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="next-sem-credits-input"
                  className="block text-xs font-medium text-muted-foreground"
                >
                  Planned Upcoming Credits (for estimate)
                </label>
                <input
                  id="next-sem-credits-input"
                  type="number"
                  min="1"
                  value={plannedCreditsInput}
                  onChange={(e) => setPlannedCreditsInput(e.target.value)}
                  className="luminca-input h-8 w-full rounded-lg px-2.5 font-mono text-xs"
                />
              </div>
            </form>

            {targetAnalysis.targetCgpa !== null && (
              <div className="space-y-1 rounded-xl border border-border bg-muted/75 p-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Gap vs Target:</span>
                  <span className="font-mono font-semibold text-foreground">
                    {targetAnalysis.difference !== null
                      ? targetAnalysis.difference > 0
                        ? `-${targetAnalysis.difference.toFixed(2)}`
                        : `+${Math.abs(targetAnalysis.difference).toFixed(2)}`
                      : '—'}
                  </span>
                </div>
                {targetAnalysis.estimatedRequiredNextGpa !== null && (
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    <span className="font-semibold text-[var(--tone-warning-text)]">
                      Estimate only (not actual):{' '}
                    </span>
                    {targetAnalysis.isWithinScale
                      ? `~${targetAnalysis.estimatedRequiredNextGpa.toFixed(2)} GPA needed across next ${Number(plannedCreditsInput) || 20} credits.`
                      : `Requires ${targetAnalysis.estimatedRequiredNextGpa.toFixed(2)} next term (exceeds ${activeScale.maxGpa} scale).`}
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Marks & Percentage Calculator (Strictly Separate from CGPA) */}
        <Card className="luminca-glass-card lg:col-span-3">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2 text-base text-foreground">
              <Calculator className="size-4 text-[var(--tone-violet-text)]" />
              <span>Percentage Calculator</span>
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Computes `(Marks ÷ Max) × 100` separately from CGPA.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-3 pt-4">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label
                  htmlFor="calc-marks-input"
                  className="block text-[11px] font-medium text-foreground"
                >
                  Marks Obtained
                </label>
                <input
                  id="calc-marks-input"
                  type="number"
                  min="0"
                  step="0.5"
                  value={calcMarks}
                  onChange={(e) => setCalcMarks(e.target.value)}
                  placeholder="e.g. 435"
                  className="luminca-input h-9 w-full rounded-lg px-2.5 font-mono text-xs"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="calc-max-input"
                  className="block text-[11px] font-medium text-foreground"
                >
                  Maximum Marks
                </label>
                <input
                  id="calc-max-input"
                  type="number"
                  min="1"
                  step="1"
                  value={calcMaxMarks}
                  onChange={(e) => setCalcMaxMarks(e.target.value)}
                  className="luminca-input h-9 w-full rounded-lg px-2.5 font-mono text-xs"
                />
              </div>
            </div>

            <div className="rounded-xl border border-border bg-muted/75 p-3 text-center">
              <div className="text-[11px] text-muted-foreground">
                Calculated Percentage
              </div>
              <div className="mt-0.5 font-mono text-2xl font-bold text-foreground tabular-nums">
                {calcPct !== null ? `${calcPct.toFixed(2)}%` : '—'}
              </div>
              {calcPct !== null && (
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {calcConvertedRule !== null
                    ? `Configured Rule Equivalent: ${calcConvertedRule.toFixed(2)} GPA`
                    : 'Percentage is kept distinct from CGPA unless your scale sets a conversion divisor.'}
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Semester Management + Subject Grade Entries */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Semesters List */}
        <Card className="luminca-glass-card lg:col-span-4">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="flex items-center gap-2 text-base text-foreground">
              <BookOpen className="size-4 text-[var(--tone-success-text)]" />
              <span>Semesters ({orderedSemesters.length})</span>
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Add, rename, exclude incomplete terms, or review history.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4 pt-4">
            <form onSubmit={handleAddSemester} className="flex gap-2">
              <input
                type="text"
                value={newSemesterName}
                onChange={(e) => setNewSemesterName(e.target.value)}
                placeholder={`e.g. Semester ${orderedSemesters.length + 1}`}
                aria-label="New semester name"
                className="luminca-input h-9 flex-1 rounded-lg px-3 text-xs"
              />
              <Button
                type="submit"
                size="sm"
                className="h-9 bg-[var(--cta-bg)] px-3 text-xs text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
              >
                <Plus className="size-3.5" />
                <span>Add</span>
              </Button>
            </form>

            {orderedSemesters.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border bg-muted/60 px-4 py-6 text-center text-xs text-muted-foreground">
                Add your first semester above (e.g. Semester 1).
              </p>
            ) : (
              <ul className="space-y-2">
                {orderedSemesters.map((sem) => {
                  const summary = cgpaSummary.semesterHistory.find(
                    (h) => h.semesterId === sem.id,
                  );
                  const isActive = currentSemester?.id === sem.id;
                  const isEditing = editingSemesterId === sem.id;

                  return (
                    <li
                      key={sem.id}
                      className={cn(
                        'rounded-xl border p-3 text-xs transition-all',
                        isActive
                          ? 'border-[var(--ring)] bg-card shadow-xs ring-1 ring-[var(--ring)]/40'
                          : 'border-border bg-muted/65',
                      )}
                    >
                      {isEditing ? (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={editingSemesterName}
                            onChange={(e) =>
                              setEditingSemesterName(e.target.value)
                            }
                            className="luminca-input h-8 w-full rounded px-2.5 text-xs"
                          />
                          <input
                            type="text"
                            value={editingSemesterNotes}
                            onChange={(e) =>
                              setEditingSemesterNotes(e.target.value)
                            }
                            placeholder="Optional semester notes..."
                            className="luminca-input h-8 w-full rounded px-2.5 text-xs"
                          />
                          <div className="flex justify-end gap-1.5">
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              onClick={() => setEditingSemesterId(null)}
                              className="h-7 text-[11px]"
                            >
                              Cancel
                            </Button>
                            <Button
                              type="button"
                              size="xs"
                              onClick={() => handleSaveSemesterRename(sem.id)}
                              className="h-7 bg-[var(--cta-bg)] text-[11px] text-[var(--cta-fg)]"
                            >
                              Save
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedSemesterId(sem.id)}
                              className="min-w-0 flex-1 cursor-pointer text-left"
                            >
                              <div className="font-semibold text-foreground">
                                {sem.name}
                              </div>
                              <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                                GPA:{' '}
                                {summary?.gpa !== null && summary?.gpa !== undefined
                                  ? summary.gpa.toFixed(2)
                                  : '—'}{' '}
                                · {summary?.totalCredits ?? 0} credits ·{' '}
                                {summary?.subjectCount ?? 0} subjects
                              </div>
                            </button>

                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingSemesterId(sem.id);
                                  setEditingSemesterName(sem.name);
                                  setEditingSemesterNotes(sem.notes ?? '');
                                }}
                                aria-label={`Edit ${sem.name}`}
                                className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                              >
                                <Pencil className="size-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteSemester(sem.id)}
                                aria-label={`Delete ${sem.name}`}
                                className="rounded p-1 text-[var(--tone-danger-text)] hover:bg-[var(--tone-danger-bg)]"
                              >
                                <Trash2 className="size-3" />
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSemesters(
                                  orderedSemesters.map((s) =>
                                    s.id === sem.id
                                      ? { ...s, isCompleted: !s.isCompleted }
                                      : s,
                                  ),
                                )
                              }
                              className={cn(
                                'cursor-pointer rounded-md border px-2 py-0.5 text-[10px] font-medium',
                                sem.isCompleted
                                  ? 'border-[var(--tone-success-border)] bg-[var(--tone-success-bg)] text-[var(--tone-success-text)]'
                                  : 'border-border bg-card text-muted-foreground',
                              )}
                            >
                              {sem.isCompleted ? 'Completed' : 'In Progress'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSemesters(
                                  orderedSemesters.map((s) =>
                                    s.id === sem.id
                                      ? { ...s, includeInCgpa: !s.includeInCgpa }
                                      : s,
                                  ),
                                )
                              }
                              className={cn(
                                'cursor-pointer rounded-md border px-2 py-0.5 text-[10px] font-medium',
                                sem.includeInCgpa
                                  ? 'border-[var(--tone-info-border)] bg-[var(--tone-info-bg)] text-[var(--tone-info-text)]'
                                  : 'border-border bg-card text-muted-foreground',
                              )}
                            >
                              {sem.includeInCgpa
                                ? 'Included in CGPA'
                                : 'Excluded'}
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Right: Subjects, Weighted GPA Calculation & Entry Form */}
        <div className="space-y-5 lg:col-span-8">
          {!currentSemester ? (
            <Card className="luminca-glass-card">
              <CardContent className="py-12 text-center text-xs text-muted-foreground">
                Add a semester on the left to record subjects, credits, grades,
                and calculate semester GPA.
              </CardContent>
            </Card>
          ) : (
            <>
              <Card className="luminca-glass-card">
                <CardHeader className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle className="text-base text-foreground">
                      {currentSemester.name} · Subject Grades
                    </CardTitle>
                    <CardDescription className="text-xs text-muted-foreground">
                      Weighted GPA:{' '}
                      <span className="font-mono font-semibold text-foreground">
                        {currentSemSummary?.gpa !== null &&
                        currentSemSummary?.gpa !== undefined
                          ? currentSemSummary.gpa.toFixed(2)
                          : '—'}
                      </span>{' '}
                      ({currentSemSummary?.weightedPoints ?? 0} points ÷{' '}
                      {currentSemSummary?.totalCredits ?? 0} credits)
                    </CardDescription>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setSubjFormOpen((prev) => !prev)}
                    className="h-8 text-xs"
                  >
                    {subjFormOpen ? (
                      <>
                        <X className="size-3.5" />
                        <span>Hide Form</span>
                      </>
                    ) : (
                      <>
                        <Plus className="size-3.5" />
                        <span>Add Subject</span>
                      </>
                    )}
                  </Button>
                </CardHeader>

                <CardContent className="space-y-5 pt-4">
                  {subjFormOpen && (
                    <form
                      onSubmit={handleSaveSubject}
                      noValidate
                      className="space-y-3 rounded-2xl border border-border bg-muted/55 p-4"
                    >
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="space-y-1 sm:col-span-2">
                          <label className="block text-[11px] font-medium text-foreground">
                            Subject name
                          </label>
                          <input
                            type="text"
                            value={subjName}
                            onChange={(e) => {
                              setSubjName(e.target.value);
                              if (subjError) setSubjError(null);
                            }}
                            placeholder="e.g. Data Structures"
                            className="luminca-input h-9 w-full rounded-lg px-3 text-xs"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="block text-[11px] font-medium text-foreground">
                            Subject code (optional)
                          </label>
                          <input
                            type="text"
                            value={subjCode}
                            onChange={(e) => setSubjCode(e.target.value)}
                            placeholder="e.g. CS201"
                            className="luminca-input h-9 w-full rounded-lg px-3 font-mono text-xs"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="block text-[11px] font-medium text-foreground">
                            Credits
                          </label>
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            value={subjCredits}
                            onChange={(e) => setSubjCredits(e.target.value)}
                            className="luminca-input h-9 w-full rounded-lg px-3 font-mono text-xs"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="space-y-1">
                          <label className="block text-[11px] font-medium text-foreground">
                            Subject type
                          </label>
                          <select
                            value={subjType}
                            onChange={(e) =>
                              setSubjType(
                                e.target.value as AcademicSubjectType,
                              )
                            }
                            className="luminca-input h-9 w-full rounded-lg px-2.5 text-xs"
                          >
                            {SUBJECT_TYPES.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="block text-[11px] font-medium text-foreground">
                            Grade input method
                          </label>
                          <select
                            value={entryMode}
                            onChange={(e) =>
                              setEntryMode(
                                e.target.value as SubjectGradeEntryMode,
                              )
                            }
                            className="luminca-input h-9 w-full rounded-lg px-2.5 text-xs"
                          >
                            <option value="scale">From Grading Scale</option>
                            <option value="points">Manual Grade Points</option>
                            <option value="marks">From Marks &amp; Max</option>
                          </select>
                        </div>

                        {subjIsGraded && entryMode === 'scale' && (
                          <div className="space-y-1 sm:col-span-2">
                            <label className="block text-[11px] font-medium text-foreground">
                              Select grade
                            </label>
                            <select
                              value={subjGradeLabel}
                              onChange={(e) => {
                                const lbl = e.target.value;
                                setSubjGradeLabel(lbl);
                                const found = resolvePointsFromGradeLabel(
                                  lbl,
                                  activeScale,
                                );
                                if (found) {
                                  setSubjGradePoints(String(found.points));
                                }
                              }}
                              className="luminca-input h-9 w-full rounded-lg px-2.5 text-xs"
                            >
                              {activeScale.entries.map((entry) => (
                                <option key={entry.label} value={entry.label}>
                                  {entry.label} — {entry.points} pts (&gt;=
                                  {entry.minPercentage}%)
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        {subjIsGraded && entryMode === 'points' && (
                          <>
                            <div className="space-y-1">
                              <label className="block text-[11px] font-medium text-foreground">
                                Grade points
                              </label>
                              <input
                                type="number"
                                step="0.1"
                                min="0"
                                max={activeScale.maxGpa}
                                value={subjGradePoints}
                                onChange={(e) =>
                                  setSubjGradePoints(e.target.value)
                                }
                                placeholder="e.g. 9"
                                className="luminca-input h-9 w-full rounded-lg px-3 font-mono text-xs"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="block text-[11px] font-medium text-foreground">
                                Grade label (optional)
                              </label>
                              <input
                                type="text"
                                value={subjGradeLabel}
                                onChange={(e) =>
                                  setSubjGradeLabel(e.target.value)
                                }
                                placeholder="e.g. A+"
                                className="luminca-input h-9 w-full rounded-lg px-3 text-xs"
                              />
                            </div>
                          </>
                        )}

                        {subjIsGraded && entryMode === 'marks' && (
                          <>
                            <div className="space-y-1">
                              <label className="block text-[11px] font-medium text-foreground">
                                Marks obtained
                              </label>
                              <input
                                type="number"
                                step="0.5"
                                min="0"
                                value={subjMarksObtained}
                                onChange={(e) =>
                                  setSubjMarksObtained(e.target.value)
                                }
                                placeholder="e.g. 84"
                                className="luminca-input h-9 w-full rounded-lg px-3 font-mono text-xs"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="block text-[11px] font-medium text-foreground">
                                Maximum marks
                              </label>
                              <input
                                type="number"
                                step="1"
                                min="1"
                                value={subjMaxMarks}
                                onChange={(e) =>
                                  setSubjMaxMarks(e.target.value)
                                }
                                className="luminca-input h-9 w-full rounded-lg px-3 font-mono text-xs"
                              />
                            </div>
                          </>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                          <label className="flex cursor-pointer items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={subjIsGraded}
                              onChange={(e) =>
                                setSubjIsGraded(e.target.checked)
                              }
                              className="size-4 rounded accent-[var(--cta-bg)]"
                            />
                            <span>Grade received (uncheck if pending)</span>
                          </label>
                          <label className="flex cursor-pointer items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={subjIncludeInGpa}
                              onChange={(e) =>
                                setSubjIncludeInGpa(e.target.checked)
                              }
                              className="size-4 rounded accent-[var(--cta-bg)]"
                            />
                            <span>Include in GPA</span>
                          </label>
                        </div>

                        <div className="flex gap-2">
                          {editingSubjectId && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={resetSubjectForm}
                              className="h-8 text-xs"
                            >
                              Cancel Edit
                            </Button>
                          )}
                          <Button
                            type="submit"
                            size="sm"
                            className="h-8 bg-[var(--cta-bg)] px-4 text-xs text-[var(--cta-fg)] hover:bg-[var(--cta-hover-bg)]"
                          >
                            <Check className="size-3.5" />
                            <span>
                              {editingSubjectId
                                ? 'Save Subject'
                                : 'Add Subject'}
                            </span>
                          </Button>
                        </div>
                      </div>

                      {subjError && (
                        <p
                          role="alert"
                          className="flex items-center gap-1.5 text-xs text-[var(--tone-danger-text)]"
                        >
                          <AlertCircle className="size-3.5 shrink-0" />
                          <span>{subjError}</span>
                        </p>
                      )}
                    </form>
                  )}

                  {/* Subject Performance List / Table */}
                  {currentSemSubjects.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border bg-muted/60 px-5 py-7 text-center text-xs text-muted-foreground">
                      No subjects added to {currentSemester.name} yet. Use the
                      form above to add courses, credits, and grades.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {/* Desktop table */}
                      <div className="hidden overflow-x-auto rounded-xl border border-border md:block">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-border bg-muted/75 text-[11px] text-muted-foreground uppercase">
                            <tr>
                              <th className="px-3.5 py-2.5">Subject</th>
                              <th className="px-3 py-2.5">Type</th>
                              <th className="px-3 py-2.5">Credits</th>
                              <th className="px-3 py-2.5">Grade</th>
                              <th className="px-3 py-2.5">Weighted</th>
                              <th className="px-3 py-2.5 text-right">
                                Actions
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border">
                            {currentSemSubjects.map((s) => {
                              const pct = computePercentage(
                                s.marksObtained,
                                s.maxMarks,
                              );
                              const weighted =
                                s.isGraded &&
                                s.includeInGpa &&
                                s.gradePoints !== null
                                  ? Math.round(
                                      s.credits * s.gradePoints * 100,
                                    ) / 100
                                  : null;

                              return (
                                <tr key={s.id} className="hover:bg-muted/40">
                                  <td className="px-3.5 py-2.5">
                                    <div className="font-medium text-foreground">
                                      {s.name}
                                    </div>
                                    <div className="font-mono text-[11px] text-muted-foreground">
                                      {s.code || 'No code'}
                                      {pct !== null ? ` · ${pct}%` : ''}
                                    </div>
                                  </td>
                                  <td className="px-3 py-2.5 text-muted-foreground">
                                    {s.subjectType}
                                  </td>
                                  <td className="px-3 py-2.5 font-mono text-foreground tabular-nums">
                                    {s.credits}
                                  </td>
                                  <td className="px-3 py-2.5">
                                    {s.isGraded && s.gradePoints !== null ? (
                                      <Badge variant="outline" className="font-mono text-[11px]">
                                        {s.gradeLabel || s.gradePoints} ({s.gradePoints} pts)
                                      </Badge>
                                    ) : (
                                      <Badge variant="outline" className="text-[10px] text-muted-foreground">
                                        Pending (Excluded)
                                      </Badge>
                                    )}
                                  </td>
                                  <td className="px-3 py-2.5 font-mono text-muted-foreground tabular-nums">
                                    {weighted !== null ? weighted : '—'}
                                  </td>
                                  <td className="px-3 py-2.5 text-right">
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => startEditSubject(s)}
                                        aria-label={`Edit ${s.name}`}
                                        className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                                      >
                                        <Pencil className="size-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onUpdateAcademicSubjects(
                                            academicSubjects.filter(
                                              (item) => item.id !== s.id,
                                            ),
                                            s.id,
                                          )
                                        }
                                        aria-label={`Delete ${s.name}`}
                                        className="rounded p-1.5 text-[var(--tone-danger-text)] hover:bg-[var(--tone-danger-bg)]"
                                      >
                                        <Trash2 className="size-3.5" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      {/* Mobile stacked cards */}
                      <div className="space-y-2 md:hidden">
                        {currentSemSubjects.map((s) => (
                          <div
                            key={s.id}
                            className="rounded-xl border border-border bg-card/85 p-3 text-xs"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="font-semibold text-foreground">
                                  {s.name}
                                </div>
                                <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                                  {s.subjectType} · {s.credits} cr ·{' '}
                                  {s.isGraded && s.gradePoints !== null
                                    ? `${s.gradeLabel || ''} (${s.gradePoints} pts)`
                                    : 'Pending'}
                                </div>
                              </div>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => startEditSubject(s)}
                                  className="rounded p-1 text-muted-foreground"
                                  aria-label={`Edit ${s.name}`}
                                >
                                  <Pencil className="size-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateAcademicSubjects(
                                      academicSubjects.filter(
                                        (item) => item.id !== s.id,
                                      ),
                                      s.id,
                                    )
                                  }
                                  className="rounded p-1 text-[var(--tone-danger-text)]"
                                  aria-label={`Delete ${s.name}`}
                                >
                                  <Trash2 className="size-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/60 px-3.5 py-2.5 text-[11px] text-muted-foreground">
                        <Info className="size-3.5 shrink-0 text-[var(--tone-info-text)]" />
                        <span>
                          Weighted Formula: Sum of (Credits × Grade Points) ÷ Total
                          Included Credits. Incomplete/ungraded or 0-credit entries
                          are safely handled without affecting GPA.
                        </span>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
