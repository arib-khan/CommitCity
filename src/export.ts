import type { YearData } from './types'
import { stats, formatNum } from './model'
export function exportSummary(data: YearData, poster = false, city?: HTMLCanvasElement) {
  const c = document.createElement('canvas')
  c.width = poster ? 1800 : 1200
  c.height = poster ? 1400 : 630
  const x = c.getContext('2d')
  if (!x) return
  const { width: w, height: h } = c,
    s = stats(data.days)
  x.fillStyle = '#12251c'
  x.fillRect(0, 0, w, h)
  x.fillStyle = '#a0e9bb'
  x.font = '600 29px Inter, sans-serif'
  x.fillText('COMMITCITY', 62, 70)
  x.fillStyle = '#edf7ef'
  x.font = 'bold 64px Inter, sans-serif'
  x.fillText(data.year + ' contribution ' + (poster ? 'city' : 'summary'), 62, 150)
  x.font = '25px Inter, sans-serif'
  x.fillStyle = '#a7bdb0'
  x.fillText(
    data.demo ? 'DEMO DATA · sample contributions' : 'GITHUB CONTRIBUTION CALENDAR · totals only',
    62,
    200,
  )
  if (poster && city) {
    const scale = Math.min((w - 124) / city.width, 740 / city.height)
    const iw = city.width * scale,
      ih = city.height * scale
    x.drawImage(city, (w - iw) / 2, 245, iw, ih)
  }
  const y = poster ? 1050 : 275
  const cells = Array.from({ length: new Date(data.year, 0, 1).getDay() }, () => 0).concat(
    data.days.map((d) => d.count),
  )
  const cell = Math.min(26, (w - 124) / 54),
    gap = 3
  cells.forEach((n, i) => {
    x.fillStyle = ['#273b31', '#28653e', '#429960', '#64bd83', '#a0e9bb'][
      Math.min(4, Math.ceil(n / 3))
    ]
    x.fillRect(62 + Math.floor(i / 7) * cell, y + (i % 7) * cell, cell - gap, cell - gap)
  })
  const metrics = [
    ['contributions', formatNum(s.total)],
    ['active days', String(s.active)],
    ['longest streak', s.longest + ' days'],
  ]
  metrics.forEach(([label, value], i) => {
    const left = 62 + (i * (w - 124)) / 3
    x.fillStyle = '#edf7ef'
    x.font = 'bold 42px Inter, sans-serif'
    x.fillText(value, left, h - 115)
    x.fillStyle = '#a7bdb0'
    x.font = '22px Inter, sans-serif'
    x.fillText(label, left, h - 81)
  })
  x.fillStyle = '#80c69b'
  x.font = '18px Inter, sans-serif'
  x.fillText(
    'Turn your code into a city.  •  Contribution totals include eligible non-commit activity.',
    62,
    h - 26,
  )
  const a = document.createElement('a')
  a.href = c.toDataURL('image/png')
  a.download = `commitcity-${data.year}-${poster ? 'poster' : 'summary'}.png`
  a.click()
}
