// Android home screen icon variants. Each variant is the same Keystone mark in a
// different colour. Android switches between launcher <activity-alias> entries through
// AppIconPlugin.kt (scripts/android/AppIconPlugin.kt), and the choice is saved in LocalPrefs.
import { nativeInvoke } from './core';
import { isTauri } from './vault';
import type { AppIconName } from './examStore';

export interface AppIconOption {
  key: AppIconName;
  label: string;
  hint: string;
}

/** Must stay in the same order and spelling as APP_ICON_VARIANTS in scripts/patch-android.mjs. */
export const APP_ICONS: AppIconOption[] = [
  { key: 'midnight', label: 'Midnight', hint: 'Deep navy · dark mode' },
  { key: 'paper', label: 'Paper', hint: 'Cream · light mode' },
  { key: 'amber', label: 'Amber', hint: 'Warm gold' },
  { key: 'pine', label: 'Pine', hint: 'Deep green' },
  { key: 'cobalt', label: 'Cobalt', hint: 'Bright blue' },
  { key: 'plum', label: 'Plum', hint: 'Deep purple' },
  { key: 'rose', label: 'Rose', hint: 'Wine red' },
];

/** True only inside the packaged Android app, where the launcher icon can be switched. */
export function isAndroidApp(): boolean {
  return isTauri() && typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent || '');
}

/** Ask Android to show the chosen launcher icon. Returns false outside the Android app. */
export async function applyAppIcon(key: string): Promise<boolean> {
  if (!isAndroidApp()) return false;
  if (!APP_ICONS.some((option) => option.key === key)) return false;
  await nativeInvoke('app_icon_set', { icon: key });
  return true;
}

/** Re-apply the saved icon when the app starts, so the launcher matches the setting after an update. */
export async function syncAppIcon(saved: AppIconName | undefined): Promise<void> {
  if (!isAndroidApp()) return;
  const key = APP_ICONS.some((option) => option.key === saved) ? saved! : 'midnight';
  try {
    await nativeInvoke('app_icon_set', { icon: key });
  } catch (error) {
    console.warn('Could not apply the saved app icon', error);
  }
}
