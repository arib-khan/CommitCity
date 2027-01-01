import { describe, it, expect } from 'vitest'
import { calendar, stats, dateKey, buildingHeight, demoData, getCycle, safeUrl } from '../src/model'
import { cityLayout } from '../src/cityLayout'
describe('calendar and streaks', () => {
  it('includes leap days but not future days', () => {
    const d = calendar(2024, [], '2024-02-29')
    expect(d.length).toBe(60)
    expect(d.at(-1)?.date).toBe('2024-02-29')
  })
  it('honors day counts and sorts dates', () => {
    const d = calendar(
      2024,
      [
        { date: '2024-01-03', count: 4 },
        { date: '2024-01-01', count: 2 },
      ],
      '2024-01-03',
    )
    expect(d.map((x) => x.count)).toEqual([2, 0, 4])
    expect(stats(d, '2024-01-03').total).toBe(6)
  })
  it('preserves yesterday streak until today ends', () => {
    const days = calendar(
      2024,
      [
        { date: '2024-01-01', count: 1 },
        { date: '2024-01-02', count: 1 },
      ],
      '2024-01-03',
    )
    expect(stats(days, '2024-01-03').current).toBe(2)
    expect(stats(days, '2024-01-03').longest).toBe(2)
  })
  it('does not report old historical streak as current', () => {
    expect(stats([{ date: '2020-01-01', count: 2 }], '2024-01-01').current).toBe(0)
  })
  it('uses local dates', () => {
    expect(dateKey(new Date(2024, 0, 2, 12))).toBe('2024-01-02')
  })
})
describe('city generation', () => {
  it('maps every day exactly once with no duplicate plot coordinates', () => {
    const plots = cityLayout(2024, calendar(2024, [], '2024-12-31'))
    expect(plots.length).toBe(366)
    expect(new Set(plots.map((p) => p.x + ',' + p.z)).size).toBe(366)
  })
  it('deterministic seeded layout', () => {
    const data = demoData(2024)
    expect(cityLayout(2024, data.days)).toEqual(cityLayout(2024, data.days))
    expect(data.demo).toBe(true)
  })
  it('uses logarithmic height and zero-height parks', () => {
    expect(buildingHeight(0)).toBe(0)
    expect(buildingHeight(1000) - buildingHeight(100)).toBeLessThan(
      buildingHeight(100) - buildingHeight(1),
    )
    expect(buildingHeight(3, 2)).toBeCloseTo(buildingHeight(3) * 2)
  })
  it('handles manual and automatic lighting', () => {
    expect(getCycle('auto', 22)).toBe('night')
    expect(getCycle('auto', 18)).toBe('sunset')
    expect(getCycle('morning', 23)).toBe('morning')
  })
  it('rejects script URLs', () => {
    expect(safeUrl('javascript:alert(1)')).toBeNull()
    expect(safeUrl('https://github.com')).toBe('https://github.com/')
  })
})
