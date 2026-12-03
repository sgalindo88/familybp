import { format, parseISO } from 'date-fns'
import { jsPDF } from 'jspdf'
import { autoTable } from 'jspdf-autotable'
import { DISCLAIMER, GUIDELINE, LEVELS, LEVEL_ORDER, PREGNANCY_ADVICE, THRESHOLDS, classify, flagReasons } from '../domain/classify'
import { ageOn, byTime, inRange, summarize } from '../domain/stats'
import { ACTIVITY_LABELS, GENDER_LABELS, type Check, type Person, type Reading, type Values } from '../domain/types'
import { evaluateCheck } from '../domain/weekCheck'

const LEFT = 14
const WIDTH = 182
const triple = (v: Values | null) => (v ? `${v.sys}/${v.dia} mmHg, pulse ${v.pul}` : '-')

interface Series {
  key: keyof Values
  name: string
  colour: [number, number, number]
}

function graph(doc: jsPDF, top: number, title: string, readings: Reading[], series: Series[], guides: number[]) {
  const height = 48
  const x0 = LEFT + 10
  const width = WIDTH - 10
  const values = [...readings.flatMap((r) => series.map((s) => r[s.key])), ...guides]
  const min = Math.floor((Math.min(...values) - 5) / 10) * 10
  const max = Math.ceil((Math.max(...values) + 5) / 10) * 10
  const first = Date.parse(readings[0].takenAt)
  const span = Date.parse(readings[readings.length - 1].takenAt) - first
  const x = (r: Reading) => x0 + (span ? ((Date.parse(r.takenAt) - first) / span) * width : width / 2)
  const y = (v: number) => top + 4 + height - ((v - min) / (max - min)) * height

  doc.setFontSize(10).setTextColor(0)
  doc.text(`${title}  (${series.map((s) => s.name).join(', ')})`, LEFT, top)
  doc.setDrawColor(180).setLineWidth(0.2).rect(x0, top + 4, width, height)
  doc.setFontSize(8).setTextColor(100)
  for (const v of new Set([min, max, ...guides])) doc.text(String(v), LEFT, y(v) + 1)
  doc.setLineDashPattern([1, 1], 0)
  guides.forEach((v) => doc.line(x0, y(v), x0 + width, y(v)))
  doc.setLineDashPattern([], 0)
  for (const s of series) {
    doc.setDrawColor(...s.colour).setFillColor(...s.colour).setLineWidth(0.4)
    readings.forEach((r, i) => {
      if (i) doc.line(x(readings[i - 1]), y(readings[i - 1][s.key]), x(r), y(r[s.key]))
      doc.circle(x(r), y(r[s.key]), 0.7, 'F')
    })
  }
  doc.text(format(parseISO(readings[0].takenAt), 'MMM d, yyyy'), x0, top + height + 8)
  doc.text(format(parseISO(readings[readings.length - 1].takenAt), 'MMM d, yyyy'), x0 + width, top + height + 8, { align: 'right' })
  return top + height + 16
}

export function buildReport(person: Person, allReadings: Reading[], checks: Check[], start: Date, end: Date, lastDay: Date) {
  const own = allReadings.filter((r) => r.personId === person.id)
  const readings = inRange(own, start, end).sort(byTime)
  const summary = summarize(readings)
  const doc = new jsPDF()

  doc.setFontSize(18).text('FamilyBP blood pressure report', LEFT, 18)
  doc.setFontSize(10)
  const lines = [
    `Name: ${person.name}`,
    `Date of birth: ${person.dateOfBirth} (age ${ageOn(person.dateOfBirth)})     Gender: ${GENDER_LABELS[person.gender]}`,
    `Usual activity: ${ACTIVITY_LABELS[person.activityLevel]}${person.isPregnant ? '     Pregnant: yes' : ''}`,
    `Period: ${format(start, 'MMM d, yyyy')} to ${format(lastDay, 'MMM d, yyyy')}     Readings: ${summary.count}`,
    `Average: ${triple(summary.average)}`,
    `Highest values: ${triple(summary.highest)}`,
    `Lowest values: ${triple(summary.lowest)}`,
    person.isPregnant
      ? PREGNANCY_ADVICE
      : `Levels: ${LEVEL_ORDER.map((l) => `${LEVELS[l].label} ${summary.levels[l]}`).join(',  ')}`,
    `Reference: ${GUIDELINE}. Low, Very high and pulse ranges are general conventions.`,
    DISCLAIMER,
  ]
  let y = 28
  for (const line of lines) {
    const wrapped: string[] = doc.splitTextToSize(line, WIDTH)
    doc.text(wrapped, LEFT, y)
    y += wrapped.length * 5.5
  }

  if (readings.length) {
    y = graph(doc, y + 6, 'Blood pressure, mmHg', readings, [
      { key: 'sys', name: 'SYS dark red', colour: [183, 28, 28] },
      { key: 'dia', name: 'DIA blue', colour: [21, 101, 192] },
    ], [THRESHOLDS.high.sys, THRESHOLDS.high.dia])
    y = graph(doc, y, 'Pulse, per minute', readings, [{ key: 'pul', name: 'PUL', colour: [60, 60, 60] }], [])
  }

  const checkRows = checks
    .filter((c) => c.personId === person.id)
    .map((c) => ({ c, result: evaluateCheck(c, own) }))
    .filter(({ c }) => parseISO(c.startDate) >= start && parseISO(c.startDate) < end)
    .map(({ c, result }) => [
      c.startDate, result.finished ? 'Finished' : 'In progress', `${result.filled}/${result.needed}`,
      triple(result.average), String(result.flagged),
    ])
  if (checkRows.length) {
    autoTable(doc, {
      startY: y,
      head: [['7-day check from', 'Status', 'Slots filled', 'Average (unflagged)', 'Flagged']],
      body: checkRows,
    })
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8
  }

  autoTable(doc, {
    startY: y,
    head: [['Date and time', 'SYS', 'DIA', 'PUL', 'Level', 'Flags', 'Note']],
    body: readings.map((r) => [
      format(parseISO(r.takenAt), 'yyyy-MM-dd HH:mm'), r.sys, r.dia, r.pul,
      person.isPregnant ? '-' : LEVELS[classify(r.sys, r.dia)].label,
      flagReasons(r).join(', '), r.note ?? '',
    ]),
    styles: { fontSize: 8 },
  })
  return doc
}
