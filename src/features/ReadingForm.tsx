import { format, parseISO } from 'date-fns'
import { useEffect, useState } from 'react'
import { Digits, Header, PersonSwitcher } from '../components/ui'
import { db, newId } from '../data/db'
import type { Data } from '../data/useData'
import type { Person, PreCheck, Values } from '../domain/types'
import { LIMITS, readingErrors } from '../domain/validate'
import { replace } from '../router'

const FIELDS: (keyof Values)[] = ['sys', 'dia', 'pul']
const toInput = (d: Date) => format(d, "yyyy-MM-dd'T'HH:mm")

const QUESTIONS: { key: keyof PreCheck; text: string }[] = [
  { key: 'rested', text: 'Rested quietly for 5 minutes?' },
  { key: 'exercised', text: 'Exercise in the last 30 minutes?' },
  { key: 'caffeine', text: 'Caffeine in the last 30 minutes?' },
  { key: 'smoked', text: 'Smoking in the last 30 minutes?' },
  { key: 'neededToilet', text: 'Needed the toilet?' },
]

export function ReadingForm({ person, data, id }: { person: Person; data: Data; id?: string }) {
  const existing = data.readings.find((r) => r.id === id)
  const owner = data.people.find((p) => p.id === existing?.personId) ?? person
  const [answers, setAnswers] = useState<Partial<PreCheck>>(existing ?? {})
  const [values, setValues] = useState<Record<keyof Values, string>>({
    sys: existing ? String(existing.sys) : '',
    dia: existing ? String(existing.dia) : '',
    pul: existing ? String(existing.pul) : '',
  })
  const [active, setActive] = useState<keyof Values>('sys')
  const [when, setWhen] = useState(existing ? toInput(parseISO(existing.takenAt)) : '')
  const [note, setNote] = useState(existing?.note ?? '')
  const [errors, setErrors] = useState<string[]>([])
  const [saving, setSaving] = useState(false)

  const next = () => setActive((a) => FIELDS[Math.min(FIELDS.indexOf(a) + 1, 2)])

  function press(key: string) {
    if (key === 'next') return next()
    const current = values[active]
    if (key === 'back') return setValues({ ...values, [active]: current.slice(0, -1) })
    // Typing into a complete field starts it again.
    const complete = current !== '' && Number(current) * 10 > LIMITS[active][1]
    const value = complete ? key : current + key
    setValues({ ...values, [active]: value })
    if (Number(value) * 10 > LIMITS[active][1]) next()
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (/^\d$/.test(e.key)) press(e.key)
      else if (e.key === 'Backspace') press('back')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  async function save() {
    const [sys, dia, pul] = FIELDS.map((f) => Number(values[f]))
    const problems = readingErrors(sys, dia, pul)
    if (QUESTIONS.some((q) => answers[q.key] === undefined)) problems.unshift('Answer all the questions about before the reading.')
    const takenAt = when ? new Date(when) : new Date()
    if (Number.isNaN(takenAt.getTime())) problems.push('Enter a valid date and time.')
    else if (takenAt.getTime() > Date.now() + 60_000) problems.push('The time cannot be in the future.')
    setErrors(problems)
    if (problems.length || saving) return
    setSaving(true)
    const now = new Date().toISOString()
    const readingId = existing?.id ?? newId()
    // Keep the original seconds when the time was not changed.
    const unchanged = existing && when === toInput(parseISO(existing.takenAt))
    await db.readings.put({
      ...(answers as PreCheck),
      id: readingId, personId: owner.id,
      takenAt: unchanged ? existing.takenAt : takenAt.toISOString(),
      sys, dia, pul, note: note.trim() || undefined,
      createdAt: existing?.createdAt ?? now, updatedAt: now,
    })
    replace(`result/${readingId}`)
  }

  return (
    <>
      <Header title={existing ? 'Edit reading' : 'New reading'} />
      {existing
        ? <p className="for">For <strong>{owner.name}</strong></p>
        : <><PersonSwitcher people={data.people} selected={person} /><p className="for">Reading for <strong>{person.name}</strong></p></>}

      <fieldset>
        <legend>Before this reading</legend>
        {QUESTIONS.map((q) => (
          <div className="question" key={q.key} role="group" aria-label={q.text}>
            <span>{q.text}</span>
            {[true, false].map((v) => (
              <button key={String(v)} type="button" className="chip" aria-pressed={answers[q.key] === v} onClick={() => setAnswers({ ...answers, [q.key]: v })}>
                {v ? 'Yes' : 'No'}
              </button>
            ))}
          </div>
        ))}
      </fieldset>

      <div className="entry">
        {FIELDS.map((f) => (
          <button key={f} type="button" className="field" aria-pressed={active === f} onClick={() => setActive(f)} aria-label={`${f.toUpperCase()} ${values[f] || 'empty'}`}>
            <span className="unit">{f.toUpperCase()}</span>
            <Digits value={values[f] || '---'} />
          </button>
        ))}
      </div>
      <div className="keypad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'back', '0', 'next'].map((k) => (
          <button key={k} type="button" onClick={() => press(k)} aria-label={k === 'back' ? 'Delete digit' : k === 'next' ? 'Next field' : k}>
            {k === 'back' ? '⌫' : k === 'next' ? 'Next' : k}
          </button>
        ))}
      </div>

      <label>Date and time (empty means now)
        <input type="datetime-local" value={when} max={toInput(new Date())} onChange={(e) => setWhen(e.target.value)} />
      </label>
      <label>Note (optional)<textarea value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} /></label>
      {errors.map((e) => <p key={e} className="error" role="alert">{e}</p>)}
      <button className="primary" disabled={saving} onClick={save}>Save reading</button>
    </>
  )
}
