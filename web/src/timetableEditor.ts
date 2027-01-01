// Timetable Editor logic: categories, 20-minute study blocks, drag-selection marks
// (school, club, free-to-study, eating) and small helpers shared by the view, drag
// module and action handlers.
import {
  hhmmFromMinutes, loadWeeklyPlan, minutesOf, saveWeeklyPlan,
  type WeeklyBlock, type WeeklyCategory, type WeeklyPlan,
} from './revision';
import type { TeSelection } from './uistate';

/** Pixels per minute in the editor grid. */
export const TE_SCALE = 0.7;
export const TE_GRID_END = 23 * 60;
export const TE_STUDY_MINUTES = 20;
export const TE_MAX_BLOCKS = 400;
/** Snap for moving and dropping blocks (minutes). */
export const TE_SNAP = 5;
/** Snap for drag-selecting an area (minutes). */
export const TE_SELECT_SNAP = 15;

export type TePaletteCat = 'study' | 'homework' | 'out' | 'eating' | 'other';
export type TeMarkKind = 'school' | 'club' | 'study' | 'eating';

export interface TePaletteItem {
  cat: TePaletteCat;
  label: string;
  /** Short name used on the block. */
  short: string;
  icon: string;
  minutes: number;
  hint: string;
}

/** Scratch-style palette blocks. Studying and Homework are always 20 minutes. */
export const TE_PALETTE: TePaletteItem[] = [
  { cat: 'study', label: 'Studying', short: 'Study', icon: 'book-open', minutes: TE_STUDY_MINUTES, hint: '20 min' },
  { cat: 'homework', label: 'Homework', short: 'Homework', icon: 'pencil-line', minutes: TE_STUDY_MINUTES, hint: '20 min' },
  { cat: 'out', label: 'Out', short: 'Out', icon: 'door-open', minutes: 60, hint: '60 min' },
  { cat: 'eating', label: 'Eating', short: 'Eating', icon: 'utensils', minutes: 30, hint: '30 min' },
  { cat: 'other', label: 'Others', short: 'Other', icon: 'shapes', minutes: 30, hint: '30 min' },
];

export function tePaletteItem(cat: string): TePaletteItem {
  return TE_PALETTE.find((p) => p.cat === cat) || TE_PALETTE[0];
}

export const TE_CAT_LABEL: Record<WeeklyCategory, string> = {
  school: 'At school', club: 'At club', study: 'Studying', homework: 'Homework', eating: 'Eating', out: 'Out', other: 'Others',
};

export function teCatOf(b: WeeklyBlock): WeeklyCategory {
  if (b.cat) return b.cat;
  if (b.kind === 'study') return 'study';
  const lower = b.title.trim().toLowerCase();
  if (lower.includes('school')) return 'school';
  if (lower.includes('club')) return 'club';
  if (lower.includes('lunch') || lower.includes('dinner') || lower.includes('eat')) return 'eating';
  if (lower.includes('homework')) return 'homework';
  if (lower.includes('out')) return 'out';
  return 'other';
}

export function teClamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function teNewId(): string {
  return `wb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/** First hour shown on the grid: the hour the student wakes up, never later than 08:00 so school stays visible. */
export function teGridStart(plan: WeeklyPlan = loadWeeklyPlan()): number {
  const wake = minutesOf(plan.wake || '07:00');
  return Math.max(0, Math.min(8 * 60, Math.floor(wake / 60) * 60));
}

export function teMinutesLabel(sel: TeSelection): string {
  return `${hhmmFromMinutes(sel.startMin)}–${hhmmFromMinutes(sel.endMin)}`;
}

/** The 20-minute grid rule: study and homework blocks are always 20 minutes long. */
export function teIsTwentyMinute(cat: WeeklyCategory): boolean {
  return cat === 'study' || cat === 'homework';
}

/** Build a block with the right kind, title and 20-minute rule for its category. */
export function teMakeBlock(cat: WeeklyCategory, day: number, startMin: number, subjectId: string | null = null, title = '', id: string | null = null, endMin?: number): WeeklyBlock {
  const fixed = teIsTwentyMinute(cat);
  const minutes = fixed ? TE_STUDY_MINUTES : Math.max(15, (endMin ?? startMin + 30) - startMin);
  let end = startMin + minutes;
  if (end > TE_GRID_END) end = TE_GRID_END;
  const start = Math.min(startMin, end - (fixed ? TE_STUDY_MINUTES : 15));
  const safeStart = Math.max(0, start);
  const safeEnd = fixed ? Math.min(TE_GRID_END, safeStart + TE_STUDY_MINUTES) : end;
  const fallbackTitle = cat === 'school' ? 'School' : cat === 'club' ? 'Club' : cat === 'study' ? 'Study'
    : cat === 'homework' ? 'Homework' : cat === 'eating' ? 'Eating' : cat === 'out' ? 'Out' : 'Other';
  return {
    id: id || teNewId(),
    day: teClamp(Math.round(day), 0, 6),
    start: hhmmFromMinutes(safeStart),
    end: hhmmFromMinutes(safeEnd),
    kind: cat === 'study' ? 'study' : 'busy',
    title: (title || fallbackTitle).slice(0, 40),
    subjectId: (cat === 'study' || cat === 'homework') && subjectId ? subjectId.slice(0, 60) : null,
    cat,
  };
}

export function teSaveBlocks(plan: WeeklyPlan, blocks: WeeklyBlock[]): WeeklyPlan {
  const sorted = blocks.slice().sort((a, b) => a.day - b.day || minutesOf(a.start) - minutesOf(b.start) || minutesOf(a.end) - minutesOf(b.end));
  return saveWeeklyPlan({ ...plan, blocks: sorted.slice(0, TE_MAX_BLOCKS) });
}

export function teUpsert(plan: WeeklyPlan, block: WeeklyBlock): WeeklyBlock[] {
  const exists = plan.blocks.some((b) => b.id === block.id);
  return exists ? plan.blocks.map((b) => (b.id === block.id ? block : b)) : [...plan.blocks, block];
}

/** First free start time on a day at or after `fromMin`, in 5-minute steps. */
export function teFirstFreeStart(plan: WeeklyPlan, day: number, fromMin: number, minutes: number): number {
  const startAt = Math.max(0, Math.ceil(fromMin / TE_SNAP) * TE_SNAP);
  const sameDay = plan.blocks.filter((b) => b.day === day);
  for (let m = startAt; m + minutes <= TE_GRID_END; m += TE_SNAP) {
    if (!sameDay.some((b) => m < minutesOf(b.end) && m + minutes > minutesOf(b.start))) return m;
  }
  return Math.max(0, Math.min(TE_GRID_END - minutes, startAt));
}

/** Remove blocks that overlap the selected area, then mark it with the chosen kind. */
export function teApplySelection(sel: TeSelection, kind: TeMarkKind): { message: string; ok: boolean } {
  const plan = loadWeeklyPlan();
  const start = teClamp(Math.min(sel.startMin, sel.endMin), 0, TE_GRID_END - TE_SELECT_SNAP);
  const end = teClamp(Math.max(sel.startMin, sel.endMin), start + TE_SELECT_SNAP, TE_GRID_END);
  const day1 = teClamp(Math.min(sel.day1, sel.day2), 0, 6);
  const day2 = teClamp(Math.max(sel.day1, sel.day2), 0, 6);
  if (end - start < TE_SELECT_SNAP) return { message: 'Select a longer time range first.', ok: false };
  // Everything already inside the selected area is replaced by the new mark.
  const blocks = plan.blocks.filter((b) => !(b.day >= day1 && b.day <= day2 && minutesOf(b.start) < end && minutesOf(b.end) > start));
  let capped = false;
  for (let day = day1; day <= day2; day += 1) {
    if (kind === 'study') {
      for (let m = start; m + TE_STUDY_MINUTES <= end; m += TE_STUDY_MINUTES) {
        if (blocks.length >= TE_MAX_BLOCKS) { capped = true; break; }
        blocks.push(teMakeBlock('study', day, m, null, 'Study'));
      }
    } else {
      if (blocks.length >= TE_MAX_BLOCKS) { capped = true; break; }
      const title = kind === 'school' ? 'School' : kind === 'club' ? 'Club' : start < 15 * 60 ? 'Lunch' : 'Dinner';
      blocks.push(teMakeBlock(kind, day, start, null, title, null, end));
    }
  }
  teSaveBlocks(plan, blocks);
  const what = kind === 'school' ? 'At school' : kind === 'club' ? 'At club' : kind === 'study' ? 'Free to study (20-minute study blocks)' : 'Lunch / dinner';
  return {
    message: capped ? `Marked ${day2 - day1 + 1} day${day2 === day1 ? '' : 's'} as ${what}. The block limit (${TE_MAX_BLOCKS}) was reached.` : `Marked ${day2 - day1 + 1} day${day2 === day1 ? '' : 's'} as ${what}.`,
    ok: true,
  };
}

/** Clear all timetable blocks inside the selected area. */
export function teClearSelection(sel: TeSelection): number {
  const plan = loadWeeklyPlan();
  const start = Math.min(sel.startMin, sel.endMin);
  const end = Math.max(sel.startMin, sel.endMin);
  const day1 = teClamp(Math.min(sel.day1, sel.day2), 0, 6);
  const day2 = teClamp(Math.max(sel.day1, sel.day2), 0, 6);
  const blocks = plan.blocks.filter((b) => !(b.day >= day1 && b.day <= day2 && minutesOf(b.start) < end && minutesOf(b.end) > start));
  const removed = plan.blocks.length - blocks.length;
  if (removed > 0) teSaveBlocks(plan, blocks);
  return removed;
}
