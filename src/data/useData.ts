import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'

/** Everything the screens need. A household's readings easily fit in memory. */
export function useData() {
  return useLiveQuery(async () => {
    const people = (await db.people.toArray()).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    const selectedId = (await db.settings.get('selectedPersonId'))?.value
    const person = people.find((p) => p.id === selectedId) ?? people[0]
    return {
      people,
      person,
      readings: await db.readings.toArray(),
      checks: await db.checks.toArray(),
      lastBackup: (await db.settings.get('lastBackup'))?.value,
    }
  })
}

export type Data = NonNullable<ReturnType<typeof useData>>
