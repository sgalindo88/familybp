import { describe, expect, it } from 'vitest'
import { classify, isFlagged, mixedNote, pulseNote } from '../src/domain/classify'
import { chartPoints, groupReadings, periodRange, summarize } from '../src/domain/stats'
import { personErrors, readingErrors } from '../src/domain/validate'
import { evaluateCheck } from '../src/domain/weekCheck'
import { reading } from './factory'

describe('classify', () => {
  it.each([
    [89, 70, 'low'], [90, 60, 'normal'], [100, 59, 'low'],
    [129, 79, 'normal'], [130, 79, 'high'], [129, 80, 'high'],
    [139, 89, 'high'], [140, 89, 'higher'], [139, 90, 'higher'],
    [179, 119, 'higher'], [180, 80, 'veryHigh'], [150, 120, 'veryHigh'],
    [150, 55, 'higher'], [85, 85, 'high'],
  ])('%i/%i is %s', (sys, dia, level) => expect(classify(sys, dia)).toBe(level))

  it('notes the low half of a mixed reading', () => {
    expect(mixedNote(150, 55)).toContain('DIA')
    expect(mixedNote(120, 70)).toBeNull()
  })

  it('notes an unusual pulse', () => {
    expect(pulseNote(60, 'light')).toBeNull()
    expect(pulseNote(100, 'light')).toBeNull()
    expect(pulseNote(101, 'light')).toContain('above')
    expect(pulseNote(52, 'very')).toContain('fit')
  })

  it('flags a reading without rest or with recent activity', () => {
    expect(isFlagged(reading())).toBe(false)
    expect(isFlagged(reading({ rested: false }))).toBe(true)
    expect(isFlagged(reading({ caffeine: true }))).toBe(true)
  })
})

describe('grouping', () => {
  const at = (minute: number, extra = {}) => reading({ takenAt: new Date(2026, 11, 3, 8, minute).toISOString(), ...extra })

  it('groups readings within 10 minutes of the first', () => {
    const groups = groupReadings([at(11), at(0), at(10)])
    expect(groups.map((g) => g.readings.length)).toEqual([2, 1])
  })

  it('classifies the average but remembers a single very high reading', () => {
    const [group] = groupReadings([at(0, { sys: 182 }), at(2, { sys: 150 })])
    expect(group.average.sys).toBe(166)
    expect(group.level).toBe('higher')
    expect(group.hasVeryHigh).toBe(true)
  })
})

describe('statistics', () => {
  const day = (d: number, sys: number) => reading({ sys, takenAt: new Date(2026, 11, d, 9).toISOString() })

  it('builds a Monday to Sunday week of daily averages', () => {
    const points = chartPoints('week', new Date(2026, 11, 3), [day(3, 120), day(3, 130), day(7, 150)])
    expect(points).toHaveLength(7)
    expect(periodRange('week', new Date(2026, 11, 3)).start.getDay()).toBe(1)
    expect(points[3]).toMatchObject({ sys: 125, sysRange: [120, 130], count: 2 })
    expect(points[0].sys).toBeNull()
  })

  it('has one point per day, month or reading', () => {
    expect(chartPoints('month', new Date(2026, 11, 3), [])).toHaveLength(31)
    expect(chartPoints('year', new Date(2026, 11, 3), [])).toHaveLength(12)
    expect(chartPoints('day', new Date(2026, 11, 3), [day(3, 1), day(3, 2), day(4, 3)])).toHaveLength(2)
  })

  it('counts levels', () => {
    expect(summarize([day(1, 120), day(2, 145)]).levels).toMatchObject({ normal: 1, higher: 1 })
    expect(summarize([]).average).toBeNull()
  })
})

describe('7-day check', () => {
  const check = { id: 'c', personId: 'p1', startDate: '2026-12-01' }
  const at = (d: number, h: number, extra = {}) => reading({ takenAt: new Date(2026, 11, d, h).toISOString(), ...extra })

  it('tracks flagged readings but leaves them out of the average', () => {
    const result = evaluateCheck(check, [at(1, 8, { sys: 120 }), at(1, 8, { sys: 160, exercised: true }), at(1, 14, { sys: 200 })], new Date(2026, 11, 2))
    expect(result.average?.sys).toBe(120)
    expect(result.days[0].morning).toEqual({ total: 2, flagged: 1 })
    expect(result).toMatchObject({ used: 1, flagged: 1, filled: 2, needed: 28, finished: false })
  })

  it('finishes after seven days and ignores other people', () => {
    const result = evaluateCheck(check, [at(1, 8, { personId: 'p2' })], new Date(2026, 11, 8))
    expect(result.finished).toBe(true)
    expect(result.average).toBeNull()
  })
})

describe('validation', () => {
  it('rejects typos', () => {
    expect(readingErrors(120, 80, 75)).toEqual([])
    expect(readingErrors(1200, 80, 75)).toHaveLength(1)
    expect(readingErrors(80, 120, 75)).toEqual(['SYS must be higher than DIA.'])
  })

  it('accepts adults only', () => {
    const today = new Date(2026, 11, 3)
    expect(personErrors('Ana', '2008-12-03', today)).toEqual([])
    expect(personErrors('Ana', '2008-12-04', today)).toHaveLength(1)
    expect(personErrors(' ', '1990-02-31', today)).toHaveLength(2)
  })
})
