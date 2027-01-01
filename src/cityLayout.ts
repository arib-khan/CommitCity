import { hash, buildingHeight, isoDay } from './model'
import type { Day } from './types'
export interface Plot extends Day {
  x: number
  z: number
  h: number
  seed: number
  index: number
  quarter: number
}
export function cityLayout(year: number, days: Day[], height = 1): Plot[] {
  const map = new Map(days.map((d) => [d.date, d.count]))
  const first = new Date(year, 0, 1, 12),
    offset = first.getDay(),
    plots: Plot[] = []
  for (let i = 0; i < 366; i++) {
    const day = new Date(year, 0, 1 + i, 12)
    if (day.getFullYear() !== year) break
    const date = `${year}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
    const count = map.get(date) ?? 0,
      week = Math.floor((i + offset) / 7),
      row = isoDay(date).getDay(),
      district = Math.floor(week / 14),
      col = week % 14
    const x = (district % 2) * 16.5 + col * 1.03 - 15,
      z = Math.floor(district / 2) * 9.6 + row * 1.03 - 7.9
    plots.push({
      date,
      count,
      x,
      z,
      h: buildingHeight(count, height),
      seed: hash(date + 'shape'),
      index: i,
      quarter: district,
    })
  }
  return plots
}
