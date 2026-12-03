import { useState } from 'react'
import { Area, CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Header, LevelTag, PersonSwitcher, PregnancyNote } from '../components/ui'
import type { Data } from '../data/useData'
import { LEVEL_ORDER, THRESHOLDS } from '../domain/classify'
import { chartPoints, inRange, periodRange, shiftPeriod, summarize, type Period, type Point } from '../domain/stats'
import type { Person, Reading, Values } from '../domain/types'

const PERIODS: Period[] = ['day', 'week', 'month', 'year']
const SERIES: Record<keyof Values, { name: string; colour: string }> = {
  sys: { name: 'SYS', colour: '#ffffff' },
  dia: { name: 'DIA', colour: '#4dd0e1' },
  pul: { name: 'PUL', colour: '#f48fb1' },
}

function Details({ active, payload, keys }: { active?: boolean; payload?: readonly { payload?: Point }[]; keys: (keyof Values)[] }) {
  const p = payload?.[0]?.payload
  if (!active || !p || !p.count) return null
  return (
    <div className="tooltip">
      <strong>{p.title}</strong>
      {keys.map((k) => {
        const range = p[`${k}Range`]!
        return <div key={k}>{SERIES[k].name} {p[k]}{p.count > 1 && ` (${range[0]}-${range[1]})`}</div>
      })}
      {p.count > 1 && <div className="muted">Average of {p.count} readings</div>}
    </div>
  )
}

function Chart({ title, points, keys, guides }: { title: string; points: Point[]; keys: (keyof Values)[]; guides: number[] }) {
  return (
    <section className="chart">
      <h2>{title}</h2>
      <ResponsiveContainer width="100%" height={240}>
        <ComposedChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
          <CartesianGrid stroke="#222" />
          <XAxis dataKey="label" stroke="#999" fontSize={12} />
          <YAxis stroke="#999" fontSize={12} domain={[(min: number) => Math.floor((Math.min(min, ...guides) - 5) / 10) * 10, (max: number) => Math.ceil((Math.max(max, ...guides) + 5) / 10) * 10]} />
          <Tooltip content={(props) => <Details {...props} keys={keys} />} />
          <Legend />
          {guides.map((g) => <ReferenceLine key={g} y={g} stroke="#fbc02d" strokeDasharray="4 4" label={{ value: String(g), fill: '#fbc02d', fontSize: 11, position: 'insideTopRight' }} />)}
          {keys.map((k) => <Area key={`${k}-range`} dataKey={`${k}Range`} stroke="none" fill={SERIES[k].colour} fillOpacity={0.18} legendType="none" connectNulls isAnimationActive={false} />)}
          {keys.map((k) => <Line key={k} dataKey={k} name={SERIES[k].name} stroke={SERIES[k].colour} strokeWidth={2} dot={{ r: 3, fill: SERIES[k].colour }} connectNulls isAnimationActive={false} />)}
        </ComposedChart>
      </ResponsiveContainer>
    </section>
  )
}

export function Graphs({ data, person, readings }: { data: Data; person: Person; readings: Reading[] }) {
  const [period, setPeriod] = useState<Period>('week')
  const [anchor, setAnchor] = useState(() => new Date())
  const range = periodRange(period, anchor)
  const points = chartPoints(period, anchor, readings)
  const summary = summarize(inRange(readings, range.start, range.end))
  const line = (v: Values | null) => v && `${v.sys}/${v.dia}, PUL ${v.pul}`

  return (
    <>
      <Header title="Graphs" />
      <PersonSwitcher people={data.people} selected={person} />
      <div className="tabs" role="group" aria-label="Period">
        {PERIODS.map((p) => <button key={p} className="chip" aria-pressed={p === period} onClick={() => setPeriod(p)}>{p[0].toUpperCase() + p.slice(1)}</button>)}
      </div>
      <div className="pager">
        <button className="chip" aria-label="Previous period" onClick={() => setAnchor(shiftPeriod(period, anchor, -1))}>&lsaquo;</button>
        <strong>{range.title}</strong>
        <button className="chip" aria-label="Next period" disabled={range.end > new Date()} onClick={() => setAnchor(shiftPeriod(period, anchor, 1))}>&rsaquo;</button>
      </div>
      {summary.count === 0 ? <p className="center muted">No readings in this period.</p> : (
        <>
          <Chart title="Blood pressure (mmHg)" points={points} keys={['sys', 'dia']} guides={[THRESHOLDS.high.sys, THRESHOLDS.high.dia]} />
          <Chart title="Pulse (/min)" points={points} keys={['pul']} guides={[]} />
          {(period !== 'day') && <p className="muted">Lines show {period === 'year' ? 'monthly' : 'daily'} averages. Shading shows lowest to highest.</p>}
          <dl className="summary">
            <dt>Readings</dt><dd>{summary.count}</dd>
            <dt>Average</dt><dd>{line(summary.average)}</dd>
            <dt>Highest values</dt><dd>{line(summary.highest)}</dd>
            <dt>Lowest values</dt><dd>{line(summary.lowest)}</dd>
          </dl>
          {person.isPregnant ? <PregnancyNote /> : (
            <ul className="counts">
              {LEVEL_ORDER.map((l) => <li key={l}><LevelTag level={l} /> {summary.levels[l]}</li>)}
            </ul>
          )}
        </>
      )}
    </>
  )
}
