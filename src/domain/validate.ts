import { ageOn } from './stats'

export const LIMITS = { sys: [50, 300], dia: [30, 200], pul: [30, 250] } as const
export const MIN_AGE = 18
export const MAX_AGE = 130

export function readingErrors(sys: number, dia: number, pul: number): string[] {
  const errors: string[] = []
  const check = (name: string, v: number, [min, max]: readonly [number, number]) => {
    if (!Number.isInteger(v) || v < min || v > max) errors.push(`${name} must be between ${min} and ${max}.`)
  }
  check('SYS', sys, LIMITS.sys)
  check('DIA', dia, LIMITS.dia)
  check('PUL', pul, LIMITS.pul)
  if (!errors.length && sys <= dia) errors.push('SYS must be higher than DIA.')
  return errors
}

export function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const d = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value)
}

export function personErrors(name: string, dateOfBirth: string, today = new Date()): string[] {
  const errors: string[] = []
  if (!name.trim()) errors.push('Enter a name.')
  if (!isRealDate(dateOfBirth)) errors.push('Enter a date of birth.')
  else {
    const age = ageOn(dateOfBirth, today)
    if (age < MIN_AGE) errors.push('FamilyBP is for adults aged 18 and over.')
    if (age > MAX_AGE) errors.push('Check the date of birth.')
  }
  return errors
}
