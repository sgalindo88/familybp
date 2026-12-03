import { format, parseISO } from 'date-fns'
import type { ReactNode } from 'react'
import { setSetting } from '../data/db'
import {
  EMERGENCY_ADVICE, LEVELS, LEVEL_ORDER, PREGNANCY_ADVICE, VERY_HIGH_ADVICE,
  classify, flagReasons, type Level,
} from '../domain/classify'
import type { Person, Reading, Values } from '../domain/types'
import { go } from '../router'

export function Header({ title }: { title: string }) {
  return (
    <header className="header">
      <button className="link" onClick={() => go('')}>&larr; Home</button>
      <h1>{title}</h1>
    </header>
  )
}

export function PersonSwitcher({ people, selected }: { people: Person[]; selected: Person }) {
  return (
    <nav className="people" aria-label="Choose person">
      {people.map((p, i) => (
        <button key={p.id} className="chip" aria-pressed={p.id === selected.id} onClick={() => setSetting('selectedPersonId', p.id)}>
          <span className="chip-number">{i + 1}</span>
          {p.name}
        </button>
      ))}
    </nav>
  )
}

export function ColourBar({ level }: { level: Level | null }) {
  return (
    <ul className="bar" aria-label={level ? `Level: ${LEVELS[level].label}` : 'No level'}>
      {LEVEL_ORDER.map((l) => (
        <li key={l} className={l === level ? 'on' : ''}>
          <span className="block" style={{ background: LEVELS[l].colour }} />
          <span className="bar-label">{LEVELS[l].label}</span>
        </li>
      ))}
    </ul>
  )
}

export function Digits({ value, size }: { value: number | string; size?: 'small' }) {
  return <span className={`digits ${size ?? ''}`}>{value}</span>
}

/** The monitor's screen: SYS, DIA and PUL with the colour bar. */
export function Display({ values, level, time }: { values: Values | null; level: Level | null; time?: string }) {
  const row = (key: keyof Values, label: string, unit: string) => (
    <div className={`row ${key}`}>
      <Digits value={values ? values[key] : '---'} />
      <span className="unit">{label}<small>{unit}</small></span>
    </div>
  )
  return (
    <section className="display">
      <ColourBar level={level} />
      <div className="values">
        {time && <div className="time">{format(parseISO(time), 'MMM d, h:mm a')}</div>}
        {row('sys', 'SYS', 'mmHg')}
        {row('dia', 'DIA', 'mmHg')}
        {row('pul', 'PUL', '/MIN')}
      </div>
    </section>
  )
}

export function LevelTag({ level }: { level: Level }) {
  return <span className="tag" style={{ borderColor: LEVELS[level].colour, color: LEVELS[level].colour }}>{LEVELS[level].label}</span>
}

export function VeryHighWarning() {
  return (
    <div className="alert danger" role="alert">
      <strong>Very high reading</strong>
      <p>{VERY_HIGH_ADVICE}</p>
      <p>{EMERGENCY_ADVICE}</p>
    </div>
  )
}

export function PregnancyNote() {
  return <p className="alert">{PREGNANCY_ADVICE}</p>
}

export function ReadingRow({ reading, person, children }: { reading: Reading; person: Person; children?: ReactNode }) {
  const flags = flagReasons(reading)
  return (
    <li className="reading">
      <div>
        <div className="reading-values">
          <Digits size="small" value={`${reading.sys}`} /> / <Digits size="small" value={`${reading.dia}`} />
          <span className="muted"> PUL {reading.pul}</span>
        </div>
        <div className="muted">{format(parseISO(reading.takenAt), 'MMM d, yyyy h:mm a')}</div>
        {flags.length > 0 && <div className="flag">&#9873; Flagged: {flags.join(', ')}</div>}
        {reading.note && <div className="muted">{reading.note}</div>}
      </div>
      <div className="reading-side">
        {!person.isPregnant && <LevelTag level={classify(reading.sys, reading.dia)} />}
        {children}
      </div>
    </li>
  )
}
