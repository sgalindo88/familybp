import { format, parseISO } from 'date-fns'
import { LEVELS, classify, flagReasons } from '../domain/classify'
import { byTime } from '../domain/stats'
import type { Person, Reading } from '../domain/types'

function cell(value: string | number): string {
  let text = String(value)
  // Stop spreadsheets from running typed text as a formula.
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export function toCsv(people: Person[], readings: Reading[]): string {
  const byId = new Map(people.map((p) => [p.id, p]))
  const rows: (string | number)[][] = [['Name', 'Date', 'Time', 'SYS (mmHg)', 'DIA (mmHg)', 'PUL (/min)', 'Level', 'Flags', 'Note']]
  for (const r of [...readings].sort(byTime)) {
    const person = byId.get(r.personId)
    if (!person) continue
    const when = parseISO(r.takenAt)
    rows.push([
      person.name, format(when, 'yyyy-MM-dd'), format(when, 'HH:mm'), r.sys, r.dia, r.pul,
      person.isPregnant ? 'Not classified' : LEVELS[classify(r.sys, r.dia)].label,
      flagReasons(r).join('; '), r.note ?? '',
    ])
  }
  return rows.map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n'
}
