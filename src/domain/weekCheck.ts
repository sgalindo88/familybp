import { addDays, format, parseISO } from 'date-fns'
import { isFlagged } from './classify'
import { average, inRange } from './stats'
import type { Check, Reading, Values } from './types'

export const CHECK_DAYS = 7
export const PER_SLOT = 2
/** Hours of the day, start inclusive, end exclusive. */
export const SLOTS = { morning: [4, 12], evening: [16, 24] } as const

export interface Slot {
  total: number
  flagged: number
}

export interface CheckResult {
  days: { date: Date; morning: Slot; evening: Slot }[]
  /** Average of the unflagged readings taken in a morning or evening slot. */
  average: Values | null
  used: number
  flagged: number
  filled: number
  needed: number
  finished: boolean
}

export function evaluateCheck(check: Check, readings: Reading[], now = new Date()): CheckResult {
  const start = parseISO(check.startDate)
  const end = addDays(start, CHECK_DAYS)
  const counted: Reading[] = []
  let flagged = 0
  let filled = 0
  const days = Array.from({ length: CHECK_DAYS }, (_, i) => {
    const date = addDays(start, i)
    const ofDay = inRange(readings.filter((r) => r.personId === check.personId), date, addDays(date, 1))
    const slot = ([from, to]: readonly [number, number]): Slot => {
      const inSlot = ofDay.filter((r) => {
        const hour = parseISO(r.takenAt).getHours()
        return hour >= from && hour < to
      })
      const good = inSlot.filter((r) => !isFlagged(r))
      counted.push(...good)
      flagged += inSlot.length - good.length
      // A flagged reading is shown in the grid and fills its place in the schedule.
      filled += Math.min(inSlot.length, PER_SLOT)
      return { total: inSlot.length, flagged: inSlot.length - good.length }
    }
    return { date, morning: slot(SLOTS.morning), evening: slot(SLOTS.evening) }
  })
  const needed = CHECK_DAYS * 2 * PER_SLOT
  return {
    days, average: average(counted), used: counted.length, flagged, filled, needed,
    finished: filled === needed || format(now, 'yyyy-MM-dd') >= format(end, 'yyyy-MM-dd'),
  }
}
