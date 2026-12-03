import { differenceInDays, parseISO } from 'date-fns'
import { Display, PersonSwitcher, PregnancyNote, VeryHighWarning } from '../components/ui'
import type { Data } from '../data/useData'
import { LEVELS } from '../domain/classify'
import { ageOn, groupReadings } from '../domain/stats'
import { go } from '../router'

const BACKUP_DAYS = 30

function needsInstallHint() {
  const isApple = /iPad|iPhone|iPod/.test(navigator.userAgent)
  const installed = window.matchMedia('(display-mode: standalone)').matches
  return isApple && !installed
}

export function Home({ data }: { data: Data }) {
  const { person, people, readings, lastBackup } = data
  if (!person) {
    return (
      <section className="welcome">
        <h1>FamilyBP</h1>
        <p>Track blood pressure for everyone at home. Readings stay on this device.</p>
        <button className="primary" onClick={() => go('person')}>Add the first person</button>
        <button className="secondary" onClick={() => go('settings')}>Restore a backup</button>
      </section>
    )
  }
  const groups = groupReadings(readings.filter((r) => r.personId === person.id))
  const latest = groups[groups.length - 1]
  const since = lastBackup ?? people[0].createdAt
  const backupDue = readings.length > 0 && differenceInDays(new Date(), parseISO(since)) >= BACKUP_DAYS

  return (
    <>
      <header className="header">
        <h1>FamilyBP</h1>
        <button className="link" onClick={() => go('people')}>People</button>
        <button className="link" onClick={() => go('settings')}>Export</button>
      </header>
      <PersonSwitcher people={people} selected={person} />
      <p className="muted center">{person.name}, age {ageOn(person.dateOfBirth)}</p>
      <Display
        values={latest?.average ?? null}
        level={latest && !person.isPregnant ? latest.level : null}
        time={latest?.readings[latest.readings.length - 1].takenAt}
      />
      <p className="center">
        {!latest ? 'No readings yet.'
          : `${latest.readings.length > 1 ? `Average of ${latest.readings.length} readings` : 'Latest reading'}${person.isPregnant ? '' : `: ${LEVELS[latest.level].label}`}`}
      </p>
      {latest?.hasVeryHigh && <VeryHighWarning />}
      {person.isPregnant && <PregnancyNote />}
      <div className="actions">
        <button className="round white" onClick={() => go('history')}>History</button>
        <button className="round primary big" onClick={() => go('new')}>New reading</button>
        <button className="round white" onClick={() => go('graphs')}>Graphs</button>
      </div>
      <button className="secondary" onClick={() => go('check')}>7-day check</button>
      {backupDue && (
        <p className="alert">
          No backup in the last {BACKUP_DAYS} days. <button className="link" onClick={() => go('settings')}>Back up now</button>
        </p>
      )}
      {needsInstallHint() && (
        <p className="alert">To keep your data safe on iPhone or iPad, tap Share, then "Add to Home Screen", and use the app from there.</p>
      )}
    </>
  )
}
