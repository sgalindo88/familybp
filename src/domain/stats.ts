import {
  addDays, addMonths, addWeeks, addYears, differenceInYears, format, parseISO,
  startOfDay, startOfMonth, startOfWeek, startOfYear,
} from 'date-fns'
import { classify, isVeryHigh, type Level } from './classify'
import type { Reading, Values } from './types'

export const GROUP_WINDOW_MS = 10 * 60 * 1000

export const byTime = (a: Reading, b: Reading) => Date.parse(a.takenAt) - Date.parse(b.takenAt)

export function average(readings: Values[]): Values | null {
  if (!readings.length) return null
  const mean = (key: keyof Values) => Math.round(readings.reduce((n, r) => n + r[key], 0) / readings.length)
  return { sys: mean('sys'), dia: mean('dia'), pul: mean('pul') }
}

export interface Group {
  readings: Reading[]
  average: Values
  level: Level
  /** True if any single reading is very high, even when the average is lower. */
  hasVeryHigh: boolean
}

/** Readings of ONE person within 10 minutes of the first reading of a group belong to it. */
export function groupReadings(readings: Reading[]): Group[] {
  const buckets: Reading[][] = []
  for (const r of [...readings].sort(byTime)) {
    const current = buckets[buckets.length - 1]
    if (current && Date.parse(r.takenAt) - Date.parse(current[0].takenAt) <= GROUP_WINDOW_MS) current.push(r)
    else buckets.push([r])
  }
  return buckets.map((bucket) => {
    const avg = average(bucket)!
    return {
      readings: bucket,
      average: avg,
      level: classify(avg.sys, avg.dia),
      hasVeryHigh: bucket.some((r) => isVeryHigh(r.sys, r.dia)),
    }
  })
}

export type Period = 'day' | 'week' | 'month' | 'year'

export function periodRange(period: Period, anchor: Date): { start: Date; end: Date; title: string } {
  if (period === 'day') {
    const start = startOfDay(anchor)
    return { start, end: addDays(start, 1), title: format(start, 'EEE, MMM d, yyyy') }
  }
  if (period === 'week') {
    const start = startOfWeek(anchor, { weekStartsOn: 1 })
    return { start, end: addWeeks(start, 1), title: `${format(start, 'MMM d')} - ${format(addDays(start, 6), 'MMM d, yyyy')}` }
  }
  if (period === 'month') {
    const start = startOfMonth(anchor)
    return { start, end: addMonths(start, 1), title: format(start, 'MMMM yyyy') }
  }
  const start = startOfYear(anchor)
  return { start, end: addYears(start, 1), title: format(start, 'yyyy') }
}

export function shiftPeriod(period: Period, anchor: Date, step: 1 | -1): Date {
  const add = { day: addDays, week: addWeeks, month: addMonths, year: addYears }[period]
  return add(periodRange(period, anchor).start, step)
}

export const inRange = (readings: Reading[], start: Date, end: Date) =>
  readings.filter((r) => {
    const t = Date.parse(r.takenAt)
    return t >= start.getTime() && t < end.getTime()
  })

export interface Point {
  key: string
  label: string
  title: string
  sys: number | null
  dia: number | null
  pul: number | null
  sysRange: [number, number] | null
  diaRange: [number, number] | null
  pulRange: [number, number] | null
  count: number
}

function toPoint(key: string, label: string, title: string, readings: Reading[]): Point {
  const avg = average(readings)
  const range = (k: keyof Values): [number, number] | null =>
    readings.length ? [Math.min(...readings.map((r) => r[k])), Math.max(...readings.map((r) => r[k]))] : null
  return {
    key, label, title,
    sys: avg?.sys ?? null, dia: avg?.dia ?? null, pul: avg?.pul ?? null,
    sysRange: range('sys'), diaRange: range('dia'), pulRange: range('pul'),
    count: readings.length,
  }
}

/** Day: one point per reading. Week and month: one per day. Year: one per month. */
export function chartPoints(period: Period, anchor: Date, readings: Reading[]): Point[] {
  const { start, end } = periodRange(period, anchor)
  const within = inRange(readings, start, end).sort(byTime)
  if (period === 'day') {
    return within.map((r) => {
      const time = format(parseISO(r.takenAt), 'h:mm a')
      return toPoint(r.id, time, time, [r])
    })
  }
  const monthly = period === 'year'
  const points: Point[] = []
  for (let d = start; d < end; d = monthly ? addMonths(d, 1) : addDays(d, 1)) {
    const next = monthly ? addMonths(d, 1) : addDays(d, 1)
    points.push(toPoint(
      d.toISOString(),
      format(d, monthly ? 'MMM' : period === 'week' ? 'EEE' : 'd'),
      format(d, monthly ? 'MMMM yyyy' : 'EEE, MMM d'),
      inRange(within, d, next),
    ))
  }
  return points
}

export interface Summary {
  count: number
  average: Values | null
  highest: Values | null
  lowest: Values | null
  levels: Record<Level, number>
}

export function summarize(readings: Reading[]): Summary {
  const levels: Record<Level, number> = { veryHigh: 0, higher: 0, high: 0, normal: 0, low: 0 }
  readings.forEach((r) => levels[classify(r.sys, r.dia)]++)
  const pick = (fn: (...n: number[]) => number): Values | null =>
    readings.length
      ? { sys: fn(...readings.map((r) => r.sys)), dia: fn(...readings.map((r) => r.dia)), pul: fn(...readings.map((r) => r.pul)) }
      : null
  return { count: readings.length, average: average(readings), highest: pick(Math.max), lowest: pick(Math.min), levels }
}

export const ageOn = (dateOfBirth: string, today = new Date()) => differenceInYears(today, parseISO(dateOfBirth))
