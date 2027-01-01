// Target grades: the grade a student is aiming for in each subject.
// Stored per device (kept in the synced store when the key is registered, otherwise the local mirror).
import { readStore, writeStore } from './examStore';

export interface SubjectTarget {
  grade: number;
  updatedAt: number;
}

export type TargetMap = Record<string, SubjectTarget>;

export const TARGETS_KEY = 'keystone.targets.v1';
export const TARGET_GRADES = [9, 8, 7, 6, 5, 4, 3, 2, 1] as const;

/** Simple study benchmarks, not exam-board grade boundaries or predictions. */
export const TARGET_BENCHMARKS: Record<number, number> = {
  9: 85,
  8: 78,
  7: 72,
  6: 65,
  5: 58,
  4: 50,
  3: 42,
  2: 34,
  1: 25,
};

export function targetBenchmark(grade: number): number {
  return TARGET_BENCHMARKS[grade] ?? 50;
}

export function validTargetGrade(value: unknown): number | null {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 9 ? n : null;
}

export function loadTargets(): TargetMap {
  const raw = readStore<Record<string, unknown>>(TARGETS_KEY, {});
  const out: TargetMap = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [subjectId, value] of Object.entries(raw)) {
    if (!subjectId) continue;
    const gradeRaw = typeof value === 'number' ? value : (value as { grade?: unknown } | null)?.grade;
    const grade = validTargetGrade(gradeRaw);
    if (grade === null) continue;
    const updatedRaw = (value as { updatedAt?: unknown } | null)?.updatedAt;
    out[subjectId] = { grade, updatedAt: typeof updatedRaw === 'number' && Number.isFinite(updatedRaw) ? updatedRaw : 0 };
  }
  return out;
}

export function saveTargets(map: TargetMap): void {
  writeStore(TARGETS_KEY, map);
}

/** Set, change or clear (grade = null) the target for one subject. Returns the new map. */
export function setSubjectTarget(subjectId: string, grade: number | null): TargetMap {
  const map = loadTargets();
  if (!subjectId) return map;
  const valid = grade === null ? null : validTargetGrade(grade);
  if (valid === null) delete map[subjectId];
  else map[subjectId] = { grade: valid, updatedAt: Date.now() };
  saveTargets(map);
  return map;
}

export function targetFor(map: TargetMap, subjectId: string): number | null {
  return map[subjectId]?.grade ?? null;
}
