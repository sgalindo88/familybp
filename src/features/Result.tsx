import { Display, Header, PregnancyNote, ReadingRow, VeryHighWarning } from '../components/ui'
import type { Data } from '../data/useData'
import { LEVELS, classify, flagReasons, mixedNote, pulseNote } from '../domain/classify'
import { groupReadings } from '../domain/stats'
import { go, replace } from '../router'

export function Result({ data, id }: { data: Data; id: string }) {
  const reading = data.readings.find((r) => r.id === id)
  const person = data.people.find((p) => p.id === reading?.personId)
  if (!reading || !person) return <><Header title="Result" /><p>Loading reading...</p></>

  const group = groupReadings(data.readings.filter((r) => r.personId === person.id))
    .find((g) => g.readings.some((r) => r.id === id))!
  const grouped = group.readings.length > 1
  const values = grouped ? group.average : reading
  const level = classify(values.sys, values.dia)
  const flags = flagReasons(reading)
  const notes = [mixedNote(values.sys, values.dia), pulseNote(values.pul, person.activityLevel)].filter(Boolean)

  return (
    <>
      <Header title={`Result for ${person.name}`} />
      {group.hasVeryHigh && <VeryHighWarning />}
      <Display values={values} level={person.isPregnant ? null : level} time={reading.takenAt} />
      {grouped && <p className="center muted">Average of {group.readings.length} readings taken within 10 minutes</p>}
      {person.isPregnant ? <PregnancyNote /> : (
        <div className="verdict" style={{ borderColor: LEVELS[level].colour }}>
          <h2 style={{ color: LEVELS[level].colour }}>{LEVELS[level].label}</h2>
          <p>{LEVELS[level].explanation}</p>
          <p className="muted">{LEVELS[level].rule}</p>
        </div>
      )}
      {!person.isPregnant && notes.map((n) => <p className="alert" key={n}>{n}</p>)}
      {flags.length > 0 && <p className="alert">This reading is flagged ({flags.join(', ')}), so it may not reflect your resting blood pressure.</p>}
      {grouped && <ul className="list">{group.readings.map((r) => <ReadingRow key={r.id} reading={r} person={person} />)}</ul>}
      <button className="primary" onClick={() => replace('new')}>Take another reading</button>
      <button className="secondary" onClick={() => go('')}>Done</button>
    </>
  )
}
