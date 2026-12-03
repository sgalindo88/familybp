import { addDays, format } from 'date-fns'
import { Display, Header, PersonSwitcher, PregnancyNote, VeryHighWarning } from '../components/ui'
import { db, newId } from '../data/db'
import type { Data } from '../data/useData'
import { LEVELS, classify, isVeryHigh } from '../domain/classify'
import { inRange } from '../domain/stats'
import type { Person, Reading } from '../domain/types'
import { PER_SLOT, evaluateCheck, type Slot } from '../domain/weekCheck'
import { go } from '../router'

function Cell({ slot }: { slot: Slot }) {
  return (
    <td className={slot.total >= PER_SLOT ? 'done' : ''}>
      {Math.min(slot.total, PER_SLOT)}/{PER_SLOT}
      {slot.flagged > 0 && <span className="flag" title="Flagged readings"> &#9873;{slot.flagged}</span>}
    </td>
  )
}

export function WeekCheck({ data, person, readings }: { data: Data; person: Person; readings: Reading[] }) {
  const checks = data.checks.filter((c) => c.personId === person.id).sort((a, b) => b.startDate.localeCompare(a.startDate))
  const [check, ...past] = checks
  const result = check && evaluateCheck(check, readings)
  const level = result?.average && !person.isPregnant ? classify(result.average.sys, result.average.dia) : null
  const veryHigh = result && inRange(readings, result.days[0].date, addDays(result.days[6].date, 1)).some((r) => isVeryHigh(r.sys, r.dia))
  const start = () => db.checks.put({ id: newId(), personId: person.id, startDate: format(new Date(), 'yyyy-MM-dd') })

  return (
    <>
      <Header title="7-day check" />
      <PersonSwitcher people={data.people} selected={person} />
      <p>For 7 days, take 2 readings in the morning (4 am to noon) and 2 in the evening (4 pm to midnight), 1 minute apart, after resting 5 minutes.</p>
      {person.isPregnant && <PregnancyNote />}
      {!check || !result ? <button className="primary" onClick={start}>Start a 7-day check</button> : (
        <>
          <p><strong>{result.finished ? 'Finished' : 'In progress'}</strong>: {result.filled} of {result.needed} readings in place.</p>
          <table className="grid">
            <thead><tr><th>Day</th><th>Morning</th><th>Evening</th></tr></thead>
            <tbody>
              {result.days.map((d) => (
                <tr key={d.date.toISOString()}>
                  <th scope="row">{format(d.date, 'EEE, MMM d')}</th>
                  <Cell slot={d.morning} />
                  <Cell slot={d.evening} />
                </tr>
              ))}
            </tbody>
          </table>
          {veryHigh && <VeryHighWarning />}
          <h2>{result.finished ? 'Result' : 'Average so far'}</h2>
          <Display values={result.average} level={level} />
          <p className="center">{level ? LEVELS[level].label : ''}</p>
          <p className="muted">
            Based on {result.used} unflagged readings. {result.flagged} flagged readings are tracked in history but left out of this average.
          </p>
          {!result.finished && <button className="primary" onClick={() => go('new')}>New reading</button>}
          {result.finished
            ? <button className="primary" onClick={start}>Start a new check</button>
            : <button className="secondary" onClick={() => window.confirm('Cancel this check? Your readings are kept.') && db.checks.delete(check.id)}>Cancel check</button>}
        </>
      )}
      {past.length > 0 && (
        <>
          <h2>Earlier checks</h2>
          <ul className="list">
            {past.map((c) => {
              const r = evaluateCheck(c, readings)
              return <li key={c.id} className="reading"><span>From {c.startDate}</span><span>{r.average ? `${r.average.sys}/${r.average.dia}, PUL ${r.average.pul}` : 'No unflagged readings'}</span></li>
            })}
          </ul>
        </>
      )}
    </>
  )
}
