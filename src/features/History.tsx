import { addDays, parseISO } from 'date-fns'
import { useState } from 'react'
import { Header, PersonSwitcher, ReadingRow } from '../components/ui'
import { db } from '../data/db'
import type { Data } from '../data/useData'
import { LEVELS, LEVEL_ORDER, classify, type Level } from '../domain/classify'
import { byTime } from '../domain/stats'
import type { Person, Reading } from '../domain/types'
import { go } from '../router'

export function History({ data, person, readings }: { data: Data; person: Person; readings: Reading[] }) {
  const [level, setLevel] = useState<Level | ''>('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const shown = readings
    .filter((r) => person.isPregnant || !level || classify(r.sys, r.dia) === level)
    .filter((r) => !from || parseISO(r.takenAt) >= parseISO(from))
    .filter((r) => !to || parseISO(r.takenAt) < addDays(parseISO(to), 1))
    .sort(byTime)
    .reverse()

  return (
    <>
      <Header title="History" />
      <PersonSwitcher people={data.people} selected={person} />
      <div className="filters">
        {!person.isPregnant && (
          <label>Level
            <select value={level} onChange={(e) => setLevel(e.target.value as Level | '')}>
              <option value="">All</option>
              {LEVEL_ORDER.map((l) => <option key={l} value={l}>{LEVELS[l].label}</option>)}
            </select>
          </label>
        )}
        <label>From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label>To<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
      </div>
      <p className="muted">{shown.length} of {readings.length} readings</p>
      <ul className="list">
        {shown.map((r) => (
          <ReadingRow key={r.id} reading={r} person={person}>
            <button className="link" onClick={() => go(`edit/${r.id}`)}>Edit</button>
            <button className="link" onClick={() => window.confirm(`Delete the reading ${r.sys}/${r.dia}?`) && db.readings.delete(r.id)}>Delete</button>
          </ReadingRow>
        ))}
      </ul>
    </>
  )
}
