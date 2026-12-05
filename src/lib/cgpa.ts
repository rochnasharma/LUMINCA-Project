import type {
  AcademicSemesterRecord,
  AcademicSubjectRecord,
  GradingScaleEntry,
  GradingScaleRecord,
} from '../types/study.ts';

export const DEFAULT_10_POINT_SCALE: GradingScaleRecord = {
  id: 'default-10-point',
  name: 'Standard 10-Point Scale (Editable)',
  maxGpa: 10,
  passingMarks: 40,
  isDefault: true,
  percentageDivisor: null,
  percentageOffset: null,
  entries: [
    { label: 'O', points: 10, minPercentage: 90 },
    { label: 'A+', points: 9, minPercentage: 80 },
    { label: 'A', points: 8, minPercentage: 70 },
    { label: 'B+', points: 7, minPercentage: 60 },
    { label: 'B', points: 6, minPercentage: 50 },
    { label: 'C', points: 5, minPercentage: 45 },
    { label: 'P', points: 4, minPercentage: 40 },
    { label: 'F', points: 0, minPercentage: 0 },
  ],
};

export const PRESET_4_POINT_ENTRIES: GradingScaleEntry[] = [
  { label: 'A', points: 4.0, minPercentage: 93 },
  { label: 'A-', points: 3.7, minPercentage: 90 },
  { label: 'B+', points: 3.3, minPercentage: 87 },
  { label: 'B', points: 3.0, minPercentage: 83 },
  { label: 'B-', points: 2.7, minPercentage: 80 },
  { label: 'C+', points: 2.3, minPercentage: 77 },
  { label: 'C', points: 2.0, minPercentage: 70 },
  { label: 'D', points: 1.0, minPercentage: 60 },
  { label: 'F', points: 0, minPercentage: 0 },
];

export interface SemesterGpaSummary {
  semesterId: string;
  semesterName: string;
  termOrder: number;
  isCompleted: boolean;
  includeInCgpa: boolean;
  gpa: number | null;
  totalCredits: number;
  weightedPoints: number;
  gradedCount: number;
  ungradedCount: number;
  subjectCount: number;
}

export interface CumulativeCgpaSummary {
  cgpa: number | null;
  totalCompletedCredits: number;
  totalWeightedPoints: number;
  completedSemestersCount: number;
  highestSemesterGpa: number | null;
  latestSemesterGpa: number | null;
  semesterHistory: SemesterGpaSummary[];
}

export interface TargetCgpaAnalysis {
  currentCgpa: number | null;
  targetCgpa: number | null;
  difference: number | null;
  estimatedRequiredNextGpa: number | null;
  isWithinScale: boolean;
  isEstimate: true;
}

export function roundToTwo(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function computePercentage(
  marksObtained: number | null | undefined,
  maxMarks: number | null | undefined,
): number | null {
  if (
    typeof marksObtained !== 'number' ||
    typeof maxMarks !== 'number' ||
    !Number.isFinite(marksObtained) ||
    !Number.isFinite(maxMarks) ||
    maxMarks <= 0 ||
    marksObtained < 0
  ) {
    return null;
  }
  return roundToTwo((marksObtained / maxMarks) * 100);
}

/**
 * Applies an institution-configured conversion formula ONLY when the student
 * explicitly supplies `percentageDivisor` (never invents arbitrary conversion rules).
 */
export function convertPercentageWithConfiguredRule(
  percentage: number | null,
  scale: Pick<GradingScaleRecord, 'percentageDivisor' | 'percentageOffset' | 'maxGpa'>,
): number | null {
  if (
    percentage === null ||
    !scale.percentageDivisor ||
    !Number.isFinite(scale.percentageDivisor) ||
    scale.percentageDivisor <= 0
  ) {
    return null;
  }
  const offset =
    typeof scale.percentageOffset === 'number' && Number.isFinite(scale.percentageOffset)
      ? scale.percentageOffset
      : 0;
  const raw = percentage / scale.percentageDivisor - offset;
  return roundToTwo(Math.max(0, Math.min(scale.maxGpa, raw)));
}

export function resolveGradeFromPercentage(
  percentage: number,
  scale: GradingScaleRecord,
): GradingScaleEntry | null {
  if (!Number.isFinite(percentage) || scale.entries.length === 0) return null;
  const sorted = [...scale.entries].sort(
    (a, b) => b.minPercentage - a.minPercentage,
  );
  for (const entry of sorted) {
    if (percentage >= entry.minPercentage) {
      return entry;
    }
  }
  return sorted[sorted.length - 1] ?? null;
}

export function resolvePointsFromGradeLabel(
  label: string,
  scale: GradingScaleRecord,
): GradingScaleEntry | null {
  const norm = label.trim().toLowerCase();
  if (!norm) return null;
  return (
    scale.entries.find((e) => e.label.trim().toLowerCase() === norm) ?? null
  );
}

export function isSubjectIncludedInGpa(subject: AcademicSubjectRecord): boolean {
  return (
    subject.includeInGpa !== false &&
    subject.isGraded !== false &&
    typeof subject.credits === 'number' &&
    Number.isFinite(subject.credits) &&
    subject.credits > 0 &&
    typeof subject.gradePoints === 'number' &&
    Number.isFinite(subject.gradePoints) &&
    subject.gradePoints >= 0
  );
}

export function computeSemesterGpa(
  semester: AcademicSemesterRecord,
  subjects: AcademicSubjectRecord[],
): SemesterGpaSummary {
  const semSubjects = subjects.filter((s) => s.semesterId === semester.id);
  let totalCredits = 0;
  let weightedPoints = 0;
  let gradedCount = 0;
  let ungradedCount = 0;

  for (const subject of semSubjects) {
    if (isSubjectIncludedInGpa(subject)) {
      const gp = subject.gradePoints as number;
      totalCredits += subject.credits;
      weightedPoints += subject.credits * gp;
      gradedCount += 1;
    } else {
      ungradedCount += 1;
    }
  }

  const gpa =
    totalCredits > 0 ? roundToTwo(weightedPoints / totalCredits) : null;

  return {
    semesterId: semester.id,
    semesterName: semester.name,
    termOrder: semester.termOrder,
    isCompleted: semester.isCompleted,
    includeInCgpa: semester.includeInCgpa,
    gpa,
    totalCredits: roundToTwo(totalCredits),
    weightedPoints: roundToTwo(weightedPoints),
    gradedCount,
    ungradedCount,
    subjectCount: semSubjects.length,
  };
}

export function computeCumulativeCgpa(
  semesters: AcademicSemesterRecord[],
  subjects: AcademicSubjectRecord[],
): CumulativeCgpaSummary {
  const orderedSemesters = [...semesters].sort(
    (a, b) => a.termOrder - b.termOrder,
  );
  const semesterHistory = orderedSemesters.map((sem) =>
    computeSemesterGpa(sem, subjects),
  );

  let totalCredits = 0;
  let totalWeightedPoints = 0;
  let completedSemestersCount = 0;
  let highestSemesterGpa: number | null = null;
  let latestSemesterGpa: number | null = null;

  for (const semSummary of semesterHistory) {
    if (!semSummary.includeInCgpa) {
      continue;
    }

    if (semSummary.gpa !== null) {
      if (highestSemesterGpa === null || semSummary.gpa > highestSemesterGpa) {
        highestSemesterGpa = semSummary.gpa;
      }
      latestSemesterGpa = semSummary.gpa;
    }

    if (semSummary.totalCredits > 0) {
      totalCredits += semSummary.totalCredits;
      totalWeightedPoints += semSummary.weightedPoints;
    }
    if (semSummary.isCompleted) {
      completedSemestersCount += 1;
    }
  }

  const cgpa =
    totalCredits > 0 ? roundToTwo(totalWeightedPoints / totalCredits) : null;

  return {
    cgpa,
    totalCompletedCredits: roundToTwo(totalCredits),
    totalWeightedPoints: roundToTwo(totalWeightedPoints),
    completedSemestersCount,
    highestSemesterGpa,
    latestSemesterGpa,
    semesterHistory,
  };
}

export function computeTargetCgpaAnalysis(params: {
  summary: CumulativeCgpaSummary;
  targetCgpa: number | null;
  plannedNextCredits?: number;
  maxGpa?: number;
}): TargetCgpaAnalysis {
  const { summary, targetCgpa, plannedNextCredits = 20, maxGpa = 10 } = params;
  if (
    targetCgpa === null ||
    !Number.isFinite(targetCgpa) ||
    targetCgpa < 0
  ) {
    return {
      currentCgpa: summary.cgpa,
      targetCgpa: null,
      difference: null,
      estimatedRequiredNextGpa: null,
      isWithinScale: true,
      isEstimate: true,
    };
  }

  const difference =
    summary.cgpa !== null ? roundToTwo(targetCgpa - summary.cgpa) : null;

  let estimatedRequiredNextGpa: number | null = null;
  let isWithinScale = true;
  if (plannedNextCredits > 0) {
    if (summary.totalCompletedCredits <= 0) {
      estimatedRequiredNextGpa = roundToTwo(targetCgpa);
    } else {
      const neededPoints =
        targetCgpa * (summary.totalCompletedCredits + plannedNextCredits) -
        summary.totalWeightedPoints;
      estimatedRequiredNextGpa = roundToTwo(neededPoints / plannedNextCredits);
    }
    isWithinScale =
      estimatedRequiredNextGpa <= maxGpa && estimatedRequiredNextGpa >= 0;
  }

  return {
    currentCgpa: summary.cgpa,
    targetCgpa: roundToTwo(targetCgpa),
    difference,
    estimatedRequiredNextGpa,
    isWithinScale,
    isEstimate: true,
  };
}
