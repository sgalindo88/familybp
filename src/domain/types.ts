export type Gender = 'female' | 'male' | 'other' | 'unspecified'
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'very'

export interface Person {
  id: string
  name: string
  /** yyyy-MM-dd */
  dateOfBirth: string
  gender: Gender
  activityLevel: ActivityLevel
  isPregnant: boolean
  createdAt: string
  updatedAt: string
}

export interface PreCheck {
  rested: boolean
  exercised: boolean
  caffeine: boolean
  smoked: boolean
  neededToilet: boolean
}

export interface Reading extends PreCheck {
  id: string
  personId: string
  /** ISO timestamp */
  takenAt: string
  sys: number
  dia: number
  pul: number
  note?: string
  createdAt: string
  updatedAt: string
}

export interface Check {
  id: string
  personId: string
  /** yyyy-MM-dd */
  startDate: string
}

export interface Values {
  sys: number
  dia: number
  pul: number
}

export const GENDER_LABELS: Record<Gender, string> = {
  female: 'Female',
  male: 'Male',
  other: 'Other',
  unspecified: 'Prefer not to say',
}

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: 'Sedentary',
  light: 'Light',
  moderate: 'Moderate',
  very: 'Very active',
}
