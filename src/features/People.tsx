import { useState, type FormEvent } from 'react'
import { Header } from '../components/ui'
import { deletePerson, newId, savePerson, setSetting } from '../data/db'
import type { Data } from '../data/useData'
import { ageOn } from '../domain/stats'
import { ACTIVITY_LABELS, GENDER_LABELS, type ActivityLevel, type Gender } from '../domain/types'
import { personErrors } from '../domain/validate'
import { go, replace } from '../router'

export function People({ data }: { data: Data }) {
  return (
    <>
      <Header title="People" />
      <ul className="list">
        {data.people.map((p, i) => (
          <li key={p.id} className="reading">
            <div>
              <strong>{i + 1}. {p.name}</strong>
              <div className="muted">
                Age {ageOn(p.dateOfBirth)}, {GENDER_LABELS[p.gender]}, {ACTIVITY_LABELS[p.activityLevel]}
                {p.isPregnant && ', pregnant'}
              </div>
            </div>
            <button className="link" onClick={() => go(`person/${p.id}`)}>Edit</button>
          </li>
        ))}
      </ul>
      <button className="primary" onClick={() => go('person')}>Add person</button>
    </>
  )
}

export function PersonForm({ data, id }: { data: Data; id?: string }) {
  const existing = data.people.find((p) => p.id === id)
  const [name, setName] = useState(existing?.name ?? '')
  const [dateOfBirth, setDateOfBirth] = useState(existing?.dateOfBirth ?? '')
  const [gender, setGender] = useState<Gender>(existing?.gender ?? 'unspecified')
  const [activityLevel, setActivity] = useState<ActivityLevel>(existing?.activityLevel ?? 'light')
  const [isPregnant, setPregnant] = useState(existing?.isPregnant ?? false)
  const [errors, setErrors] = useState<string[]>([])
  const [confirmName, setConfirmName] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    const problems = personErrors(name, dateOfBirth)
    setErrors(problems)
    if (problems.length) return
    const now = new Date().toISOString()
    const personId = existing?.id ?? newId()
    await savePerson({
      id: personId, name: name.trim(), dateOfBirth, gender, activityLevel, isPregnant,
      createdAt: existing?.createdAt ?? now, updatedAt: now,
    })
    if (!existing) await setSetting('selectedPersonId', personId)
    replace(existing ? 'people' : '')
  }

  return (
    <>
      <Header title={existing ? 'Edit person' : 'Add person'} />
      <form onSubmit={submit} noValidate>
        <label>Name<input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></label>
        <label>Date of birth<input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} /></label>
        <label>Gender
          <select value={gender} onChange={(e) => setGender(e.target.value as Gender)}>
            {Object.entries(GENDER_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label>Usual activity
          <select value={activityLevel} onChange={(e) => setActivity(e.target.value as ActivityLevel)}>
            {Object.entries(ACTIVITY_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="check"><input type="checkbox" checked={isPregnant} onChange={(e) => setPregnant(e.target.checked)} />Pregnant (readings are not classified)</label>
        {errors.map((e) => <p key={e} className="error" role="alert">{e}</p>)}
        <button className="primary" type="submit">Save</button>
      </form>
      {existing && (
        <details className="danger-zone">
          <summary>Delete this person</summary>
          <p>This permanently removes {existing.name} and all their readings.</p>
          <label>Type "{existing.name}" to confirm<input value={confirmName} onChange={(e) => setConfirmName(e.target.value)} /></label>
          <button
            className="destructive"
            disabled={confirmName.trim() !== existing.name}
            onClick={async () => { await deletePerson(existing.id); replace('people') }}
          >Delete person</button>
        </details>
      )}
    </>
  )
}
