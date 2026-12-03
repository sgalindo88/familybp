import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { applyRestore, createBackup, parseBackup, planRestore } from '../src/data/backup'
import { toCsv } from '../src/data/csv'
import { BpDatabase } from '../src/data/db'
import { buildReport } from '../src/data/report'
import { person, reading } from './factory'

async function filled(name: string) {
  const db = new BpDatabase(name)
  await db.people.add(person())
  await db.readings.bulkAdd([reading(), reading({ note: 'after lunch' })])
  await db.checks.add({ id: 'c1', personId: 'p1', startDate: '2026-12-01' })
  return db
}

describe('backup', () => {
  it('restores into an empty app and matches the original', async () => {
    const original = await createBackup(await filled('a'))
    const empty = new BpDatabase('b')
    await applyRestore(empty, await planRestore(empty, parseBackup(JSON.stringify(original))), false)
    const copy = await createBackup(empty)
    expect({ ...copy, exportedAt: '' }).toEqual({ ...original, exportedAt: '' })
  })

  it('does not duplicate, and only overwrites when asked', async () => {
    const db = await filled('c')
    const backup = await createBackup(db)
    await db.people.update('p1', { name: 'Renamed' })
    const plan = await planRestore(db, backup)
    expect(plan.readings).toEqual({ added: [], changed: [] })
    expect(plan.people.changed).toHaveLength(1)
    await applyRestore(db, plan, false)
    expect((await db.people.get('p1'))?.name).toBe('Renamed')
    await applyRestore(db, plan, true)
    expect((await db.people.get('p1'))?.name).toBe('Ana')
    expect(await db.readings.count()).toBe(2)
  })

  it('rejects foreign, damaged and orphaned files', () => {
    const base = { app: 'familybp', version: 1, exportedAt: '', people: [person()], checks: [] }
    expect(() => parseBackup('hello')).toThrow()
    expect(() => parseBackup('{"app":"other"}')).toThrow()
    expect(() => parseBackup(JSON.stringify({ ...base, readings: [reading({ sys: 9999 })] }))).toThrow(/damaged/)
    expect(() => parseBackup(JSON.stringify({ ...base, readings: [reading({ personId: 'x' })] }))).toThrow(/without a person/)
  })
})

describe('exports', () => {
  it('writes safe CSV', () => {
    const csv = toCsv([person({ name: '=HYPERLINK("x")' })], [reading({ note: 'a, b', exercised: true })])
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`)
    expect(csv).toContain('"a, b"')
    expect(csv).toContain('recent exercise')
  })

  it('builds a PDF report', () => {
    const doc = buildReport(person(), [reading()], [{ id: 'c', personId: 'p1', startDate: '2026-12-01' }],
      new Date(2026, 10, 1), new Date(2026, 11, 4), new Date(2026, 11, 3))
    expect(doc.output().startsWith('%PDF')).toBe(true)
  })
})
