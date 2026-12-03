import type { Person, Reading } from '../src/domain/types'

let n = 0

export const reading = (extra: Partial<Reading> = {}): Reading => ({
  id: `r${++n}`, personId: 'p1', takenAt: new Date(2026, 11, 3, 8).toISOString(), sys: 120, dia: 75, pul: 70,
  rested: true, exercised: false, caffeine: false, smoked: false, neededToilet: false,
  createdAt: '2026-12-03T08:00:00.000Z', updatedAt: '2026-12-03T08:00:00.000Z', ...extra,
})

export const person = (extra: Partial<Person> = {}): Person => ({
  id: 'p1', name: 'Ana', dateOfBirth: '1980-05-01', gender: 'female', activityLevel: 'moderate', isPregnant: false,
  createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', ...extra,
})
