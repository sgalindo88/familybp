import Dexie, { type Table } from 'dexie'
import type { Check, Person, Reading } from '../domain/types'

export interface Setting {
  key: 'selectedPersonId' | 'lastBackup'
  value: string
}

export class BpDatabase extends Dexie {
  people!: Table<Person, string>
  readings!: Table<Reading, string>
  checks!: Table<Check, string>
  settings!: Table<Setting, string>

  constructor(name = 'familybp') {
    super(name)
    this.version(1).stores({
      people: 'id',
      readings: 'id, personId, [personId+takenAt]',
      checks: 'id, personId',
      settings: 'key',
    })
  }
}

export const db = new BpDatabase()

export const newId = () => crypto.randomUUID()

export const setSetting = (key: Setting['key'], value: string) => db.settings.put({ key, value })

export async function savePerson(person: Person) {
  await db.people.put(person)
  // Ask the browser not to evict the data. Not every browser supports or grants this.
  await navigator.storage?.persist?.().catch(() => false)
}

export function deletePerson(id: string) {
  return db.transaction('rw', db.people, db.readings, db.checks, async () => {
    await db.readings.where('personId').equals(id).delete()
    await db.checks.where('personId').equals(id).delete()
    await db.people.delete(id)
  })
}
