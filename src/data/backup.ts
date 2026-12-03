import { isRealDate, readingErrors } from '../domain/validate'
import { ACTIVITY_LABELS, GENDER_LABELS, type Check, type Person, type Reading } from '../domain/types'
import type { BpDatabase } from './db'

export interface Backup {
  app: 'familybp'
  version: 1
  exportedAt: string
  people: Person[]
  readings: Reading[]
  checks: Check[]
}

export async function createBackup(db: BpDatabase): Promise<Backup> {
  return {
    app: 'familybp',
    version: 1,
    exportedAt: new Date().toISOString(),
    people: await db.people.toArray(),
    readings: await db.readings.toArray(),
    checks: await db.checks.toArray(),
  }
}

type Raw = Record<string, unknown>
const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v)
const isText = (v: unknown): v is string => typeof v === 'string' && v.length > 0
const isTime = (v: unknown) => isText(v) && !Number.isNaN(Date.parse(v))
const isDay = (v: unknown) => isText(v) && isRealDate(v)

const validPerson = (p: unknown) =>
  isObject(p) && isText(p.id) && isText(p.name) && isDay(p.dateOfBirth) &&
  Object.hasOwn(GENDER_LABELS, p.gender as string) && Object.hasOwn(ACTIVITY_LABELS, p.activityLevel as string) &&
  typeof p.isPregnant === 'boolean' && isTime(p.createdAt) && isTime(p.updatedAt)

const validReading = (r: unknown) =>
  isObject(r) && isText(r.id) && isText(r.personId) && isTime(r.takenAt) && isTime(r.createdAt) && isTime(r.updatedAt) &&
  readingErrors(r.sys as number, r.dia as number, r.pul as number).length === 0 &&
  ['rested', 'exercised', 'caffeine', 'smoked', 'neededToilet'].every((k) => typeof r[k] === 'boolean') &&
  (r.note === undefined || typeof r.note === 'string')

const validCheck = (c: unknown) => isObject(c) && isText(c.id) && isText(c.personId) && isDay(c.startDate)

/** Throws an Error with a readable message if the file is not a complete, valid backup. */
export function parseBackup(text: string): Backup {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('This file is not a FamilyBP backup.')
  }
  if (!isObject(data) || data.app !== 'familybp') throw new Error('This file is not a FamilyBP backup.')
  if (data.version !== 1) throw new Error('This backup was made by a different version of FamilyBP.')
  const { people, readings, checks } = data
  if (!Array.isArray(people) || !Array.isArray(readings) || !Array.isArray(checks)) throw new Error('The backup is incomplete.')
  if (!people.every(validPerson) || !readings.every(validReading) || !checks.every(validCheck))
    throw new Error('The backup contains damaged entries, so nothing was restored.')
  const ids = new Set(people.map((p) => (p as Person).id))
  if (![...readings, ...checks].every((r) => ids.has((r as Reading).personId)))
    throw new Error('The backup contains entries without a person, so nothing was restored.')
  return data as unknown as Backup
}

interface Diff<T> {
  added: T[]
  changed: T[]
}

export interface RestorePlan {
  people: Diff<Person>
  readings: Diff<Reading>
  checks: Diff<Check>
}

const same = (a: object, b: object) => {
  const stable = (o: object) => JSON.stringify(Object.entries(o).filter(([, v]) => v !== undefined).sort(([x], [y]) => x.localeCompare(y)))
  return stable(a) === stable(b)
}

function diff<T extends { id: string }>(incoming: T[], existing: T[]): Diff<T> {
  const known = new Map(existing.map((e) => [e.id, e]))
  return {
    added: incoming.filter((i) => !known.has(i.id)),
    changed: incoming.filter((i) => known.has(i.id) && !same(i, known.get(i.id)!)),
  }
}

export async function planRestore(db: BpDatabase, backup: Backup): Promise<RestorePlan> {
  return {
    people: diff(backup.people, await db.people.toArray()),
    readings: diff(backup.readings, await db.readings.toArray()),
    checks: diff(backup.checks, await db.checks.toArray()),
  }
}

/** Adds new entries. Existing ones are only replaced when `replaceChanged` is true. */
export function applyRestore(db: BpDatabase, plan: RestorePlan, replaceChanged: boolean) {
  const pick = <T,>(d: Diff<T>) => (replaceChanged ? [...d.added, ...d.changed] : d.added)
  return db.transaction('rw', db.people, db.readings, db.checks, async () => {
    await db.people.bulkPut(pick(plan.people))
    await db.readings.bulkPut(pick(plan.readings))
    await db.checks.bulkPut(pick(plan.checks))
  })
}
