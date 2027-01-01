import { formatDate, dateKey } from './model'
import type { Day, YearData } from './types'
export function Heatmap({ data, onSelect }: { data: YearData; onSelect: (day: Day) => void }) {
  const first = new Date(data.year, 0, 1).getDay(),
    today = dateKey()
  const cells: (Day | null)[] = Array.from({ length: first }, () => null)
  const values = new Map(data.days.map((d) => [d.date, d.count]))
  for (
    let t = new Date(data.year, 0, 1, 12);
    t.getFullYear() === data.year;
    t.setDate(t.getDate() + 1)
  ) {
    const date = dateKey(t)
    cells.push(date <= today ? { date, count: values.get(date) || 0 } : null)
  }
  return (
    <div className="heatmap-wrap">
      <div className="heatmap-months">
        {['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map(
          (m) => (
            <span key={m}>{m}</span>
          ),
        )}
      </div>
      <div className="heatmap">
        {cells.map((d, i) =>
          d ? (
            <button
              key={d.date}
              className={'heat-cell level-' + Math.min(4, Math.ceil(d.count / 3))}
              title={formatDate(d.date) + ': ' + d.count + ' contributions'}
              aria-label={formatDate(d.date) + ': ' + d.count + ' contributions'}
              onClick={() => onSelect(d)}
            />
          ) : (
            <span key={i} />
          ),
        )}
      </div>
      <div className="heat-legend">
        Less <i className="level-0" />
        <i className="level-1" />
        <i className="level-2" />
        <i className="level-3" />
        <i className="level-4" /> More
      </div>
    </div>
  )
}
