import { addDays, format, parseISO, subDays } from 'date-fns'
import { useState } from 'react'
import { Header } from '../components/ui'
import { applyRestore, createBackup, parseBackup, planRestore, type RestorePlan } from '../data/backup'
import { toCsv } from '../data/csv'
import { db, setSetting } from '../data/db'
import { download } from '../data/download'
import type { Data } from '../data/useData'
import { GUIDELINE, LEVELS, LEVEL_ORDER } from '../domain/classify'

const today = () => format(new Date(), 'yyyy-MM-dd')

export function Settings({ data }: { data: Data }) {
  const [plan, setPlan] = useState<RestorePlan | null>(null)
  const [replaceChanged, setReplace] = useState(false)
  const [message, setMessage] = useState('')
  const [csvFor, setCsvFor] = useState('')
  const [reportFor, setReportFor] = useState(data.person?.id ?? '')
  const [from, setFrom] = useState(() => format(subDays(new Date(), 89), 'yyyy-MM-dd'))
  const [to, setTo] = useState(today)

  async function backup() {
    download(`familybp-backup-${today()}.json`, JSON.stringify(await createBackup(db)), 'application/json')
    await setSetting('lastBackup', new Date().toISOString())
    setMessage('Backup file created.')
  }

  async function choose(file: File | undefined) {
    setPlan(null)
    setReplace(false)
    setMessage('')
    if (!file) return
    try {
      setPlan(await planRestore(db, parseBackup(await file.text())))
    } catch (error) {
      setMessage((error as Error).message)
    }
  }

  function csv() {
    const people = data.people.filter((p) => !csvFor || p.id === csvFor)
    download(`familybp-readings-${today()}.csv`, '﻿' + toCsv(people, data.readings), 'text/csv;charset=utf-8')
  }

  async function report() {
    const person = data.people.find((p) => p.id === (reportFor || data.person?.id))
    if (!person || !from || !to || from > to) return setMessage('Choose a person and a valid date range.')
    const { buildReport } = await import('../data/report')
    buildReport(person, data.readings, data.checks, parseISO(from), addDays(parseISO(to), 1), parseISO(to))
      .save(`familybp-report-${today()}.pdf`)
  }

  const changed = plan ? plan.people.changed.length + plan.readings.changed.length + plan.checks.changed.length : 0
  const added = plan ? plan.people.added.length + plan.readings.added.length + plan.checks.added.length : 0

  return (
    <>
      <Header title="Export and backup" />
      <p className="alert">Exported files contain health data and are not encrypted. Store and share them carefully.</p>
      {message && <p className="alert" role="status">{message}</p>}

      <h2>Backup</h2>
      <p className="muted">Last backup: {data.lastBackup ? format(parseISO(data.lastBackup), 'MMM d, yyyy') : 'never'}</p>
      <button className="primary" disabled={!data.people.length} onClick={backup}>Save backup file</button>

      <h2>Restore</h2>
      <label>Backup file<input type="file" accept=".json,application/json" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = '' }} /></label>
      {plan && (
        <div className="verdict">
          <p>New: {plan.people.added.length} people, {plan.readings.added.length} readings, {plan.checks.added.length} checks.</p>
          <p>Different from this device: {changed} entries.</p>
          {changed > 0 && <label className="check"><input type="checkbox" checked={replaceChanged} onChange={(e) => setReplace(e.target.checked)} />Replace those {changed} with the backup version</label>}
          <button
            className="primary"
            disabled={added === 0 && !(replaceChanged && changed)}
            onClick={async () => { await applyRestore(db, plan, replaceChanged); setPlan(null); setMessage('Backup restored.') }}
          >Restore</button>
        </div>
      )}

      {data.people.length > 0 && (
        <>
          <h2>Spreadsheet (CSV)</h2>
          <label>Who
            <select value={csvFor} onChange={(e) => setCsvFor(e.target.value)}>
              <option value="">Everyone</option>
              {data.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <button className="secondary" onClick={csv}>Export CSV</button>

          <h2>Doctor report (PDF)</h2>
          <label>Who
            <select value={reportFor} onChange={(e) => setReportFor(e.target.value)}>
              {data.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <div className="filters">
            <label>From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
            <label>To<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
          </div>
          <button className="secondary" onClick={report}>Create PDF</button>
        </>
      )}

      <h2>Levels used</h2>
      <ul className="list">{LEVEL_ORDER.map((l) => <li key={l} style={{ color: LEVELS[l].colour }}>{LEVELS[l].label}: {LEVELS[l].rule}</li>)}</ul>
      <p className="muted">Based on the {GUIDELINE}. Low, Very high and the pulse range are general conventions.</p>
    </>
  )
}
