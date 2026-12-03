/**
 * All thresholds live in this file.
 * 130/80 (definition of hypertension) and 140/90 (medication threshold) come from the
 * Hypertension Canada 2025 primary care guideline. Low, Very high and the pulse range
 * are general conventions.
 */
import type { ActivityLevel, PreCheck } from './types'

export const GUIDELINE = 'Hypertension Canada 2025 primary care guideline'

export const THRESHOLDS = {
  veryHigh: { sys: 180, dia: 120 },
  higher: { sys: 140, dia: 90 },
  high: { sys: 130, dia: 80 },
  low: { sys: 90, dia: 60 },
  pulse: { low: 60, high: 100 },
} as const

export type Level = 'low' | 'normal' | 'high' | 'higher' | 'veryHigh'

export const LEVELS: Record<Level, { label: string; colour: string; rule: string; explanation: string }> = {
  veryHigh: { label: 'Very high', colour: '#e53935', rule: 'SYS 180+ or DIA 120+', explanation: 'This is far above the normal range.' },
  higher: { label: 'Higher', colour: '#fb8c00', rule: 'SYS 140+ or DIA 90+', explanation: 'At or above 140/90, where the guideline recommends medication for hypertension. Talk to a doctor.' },
  high: { label: 'High', colour: '#fbc02d', rule: 'SYS 130+ or DIA 80+', explanation: 'At or above 130/80, the guideline definition of high blood pressure in adults. Talk to a doctor if readings stay here.' },
  normal: { label: 'Normal', colour: '#8bc34a', rule: 'Below 130/80 and at least 90/60', explanation: 'Within the normal range.' },
  low: { label: 'Low', colour: '#42a5f5', rule: 'SYS under 90 or DIA under 60', explanation: 'Below the usual range. Talk to a doctor if you feel dizzy, faint or unwell.' },
}

/** Highest first, the order of the monitor's colour bar. */
export const LEVEL_ORDER: Level[] = ['veryHigh', 'higher', 'high', 'normal', 'low']

export function classify(sys: number, dia: number): Level {
  const t = THRESHOLDS
  if (sys >= t.veryHigh.sys || dia >= t.veryHigh.dia) return 'veryHigh'
  if (sys >= t.higher.sys || dia >= t.higher.dia) return 'higher'
  if (sys >= t.high.sys || dia >= t.high.dia) return 'high'
  if (sys < t.low.sys || dia < t.low.dia) return 'low'
  return 'normal'
}

export const isVeryHigh = (sys: number, dia: number) => classify(sys, dia) === 'veryHigh'

/** Extra note for mixed readings such as 150/55. */
export function mixedNote(sys: number, dia: number): string | null {
  const level = classify(sys, dia)
  if (level === 'low' || level === 'normal') return null
  if (dia < THRESHOLDS.low.dia) return 'DIA is also low (under 60).'
  if (sys < THRESHOLDS.low.sys) return 'SYS is also low (under 90).'
  return null
}

export function pulseNote(pul: number, activity: ActivityLevel): string | null {
  const { low, high } = THRESHOLDS.pulse
  if (pul > high) return `Pulse is above the typical resting range of ${low}-${high} /min.`
  if (pul < low) {
    const base = `Pulse is below the typical resting range of ${low}-${high} /min.`
    return activity === 'very' ? `${base} This can be normal for very active, fit people.` : base
  }
  return null
}

export function flagReasons(c: PreCheck): string[] {
  const reasons: string[] = []
  if (!c.rested) reasons.push('did not rest 5 minutes')
  if (c.exercised) reasons.push('recent exercise')
  if (c.caffeine) reasons.push('recent caffeine')
  if (c.smoked) reasons.push('recent smoking')
  if (c.neededToilet) reasons.push('needed the toilet')
  return reasons
}

export const isFlagged = (c: PreCheck) => flagReasons(c).length > 0

export const VERY_HIGH_ADVICE =
  'Rest for 5 minutes and measure again. If it is still very high, contact a doctor promptly.'
export const EMERGENCY_ADVICE =
  'With chest pain, shortness of breath, weakness, vision changes, confusion or trouble speaking, call 911.'
export const PREGNANCY_ADVICE =
  'This profile is marked as pregnant, so readings are not classified. Follow the advice of your care provider.'
export const DISCLAIMER = 'FamilyBP is for tracking only. It does not diagnose.'
