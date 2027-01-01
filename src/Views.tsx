import { useEffect, useState } from 'react'
import {
  Activity,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  Code2,
  Flame,
  GitFork,
  GripVertical,
  Link2,
  Plus,
  Search,
  Star,
  Target,
  Trophy,
  Trash2,
  TrendingUp,
  Bookmark,
  Play,
  Pause,
  RotateCcw,
  Download,
  Pin,
  GitPullRequest,
  CircleDot,
  Copy,
  Github,
} from 'lucide-react'
import { useStore } from './store'
import { formatNum, stats, achievements, dateKey, ago, safeUrl } from './model'
import { Empty, External, IconButton, download, Select } from './ui'
import { Heatmap } from './Heatmap'
import type { Day, Repo, YearData } from './types'
import { extension, read } from './storage'
const monthNames = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]
const weekdayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export function RepoCard({
  repo,
  pinned,
  toggle,
  compact = false,
  demo = false,
}: {
  repo: Repo
  pinned: boolean
  toggle: () => void
  compact?: boolean
  demo?: boolean
}) {
  return (
    <article className={'repo-card ' + (compact ? 'compact' : '')}>
      <div className="repo-top">
        <div className="repo-icon" style={{ color: repo.color || 'var(--accent)' }}>
          <Code2 size={17} />
        </div>
        <div className="repo-name">
          <External url={repo.url}>{repo.name}</External>
          <span>
            {repo.private ? 'Private' : 'Public'} · {repo.language || 'No language'}
          </span>
        </div>
        <IconButton
          label={pinned ? 'Unpin repository' : 'Pin repository'}
          active={pinned}
          onClick={toggle}
        >
          <Pin size={15} />
        </IconButton>
      </div>
      {!compact && <div className="repo-owner">{repo.nameWithOwner}</div>}
      <div className="repo-meta">
        <span>
          <Star size={13} /> {formatNum(repo.stars)}
        </span>
        <span>
          <CircleDot size={13} /> {repo.issues}
        </span>
        {!compact && (
          <span>
            <GitFork size={13} /> {repo.forks}
          </span>
        )}
        <span className="repo-time">{ago(repo.updatedAt)}</span>
      </div>
      {!compact && !demo && (
        <div className="repo-actions">
          <External url={repo.url + '/commits'}>Commits</External>
          <External url={repo.url + '/issues'}>Issues</External>
          <External url={repo.url + '/pulls'}>PRs</External>
          <IconButton
            label="Copy repository URL"
            onClick={() => void navigator.clipboard.writeText(repo.url)}
          >
            <Copy size={14} />
          </IconButton>
        </div>
      )}
    </article>
  )
}
export function ActivityList({
  data,
  day,
  limit = 12,
  filter = 'All',
}: {
  data: YearData
  day?: string
  limit?: number
  filter?: string
}) {
  const items = data.activity
    .filter(
      (a) => (!day || dateKey(new Date(a.date)) === day) && (filter === 'All' || a.type === filter),
    )
    .slice(0, limit)
  if (!items.length)
    return (
      <div className="small-empty">
        {day
          ? 'No matching recent events are available for this date. Calendar counts can include activity absent from the event feed.'
          : 'No matching recent events. GitHub does not provide a complete historical event feed.'}
      </div>
    )
  return (
    <div className="activity-list">
      {items.map((a) => {
        const Icon =
          a.type === 'Pull request'
            ? GitPullRequest
            : a.type === 'Issue'
              ? CircleDot
              : a.type === 'Review'
                ? Check
                : Activity
        return (
          <div className="activity-item" key={a.id}>
            <div className={'activity-icon ' + a.type.toLowerCase().replaceAll(' ', '-')}>
              <Icon size={15} />
            </div>
            <div className="activity-text">
              <External url={a.url} className="activity-title">
                {a.title}
              </External>
              <span>
                {a.repo.split('/').at(-1)} · {a.type}
              </span>
              <small>{ago(a.date)}</small>
            </div>
            {a.url && (
              <External url={a.url} className="activity-out">
                <ArrowUpRight size={14} />
              </External>
            )}
          </div>
        )
      })}
    </div>
  )
}
function Metric({
  title,
  value,
  sub,
  icon: Icon,
}: {
  title: string
  value: string | number
  sub: string
  icon: typeof Activity
}) {
  return (
    <div className="metric-card">
      <div className="metric-title">
        <Icon size={16} />
        {title}
      </div>
      <strong>{value}</strong>
      <small>{sub}</small>
    </div>
  )
}
export function Analytics({ onDay }: { onDay: (day: Day) => void }) {
  const { data, cache, settings } = useStore(),
    s = stats(data.days),
    prev = cache[data.year - 1],
    [previous, setPrevious] = useState<YearData | undefined>(prev),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [trend, setTrend] = useState('monthly')
  const max = Math.max(1, ...(trend === 'monthly' ? s.months : s.weekly)),
    bestDay = s.total ? weekdayNames[s.weekdays.indexOf(Math.max(...s.weekdays))] : '—',
    bestMonth = s.total ? monthNames[s.months.indexOf(Math.max(...s.months))] : '—'
  const langs = Object.entries(
    data.repos.reduce<Record<string, number>>((m, r) => {
      const k = r.language || 'Unspecified'
      m[k] = (m[k] || 0) + 1
      return m
    }, {}),
  ).sort((a, b) => b[1] - a[1])
  const compare = async () => {
    setBusy(true)
    setError('')
    try {
      if (data.demo) {
        const { demoData } = await import('./model')
        setPrevious(demoData(data.year - 1))
      } else {
        const token = await read('token', '')
        if (!token) throw new Error('Connect GitHub first.')
        const { getYear } = await import('./github')
        setPrevious(await getYear(token, data.year - 1))
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to compare')
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => setPrevious(prev), [data.year, prev])
  return (
    <section className="page-content">
      <div className="view-heading">
        <div>
          <h1>Contribution analytics</h1>
          <p>Understand how your city has grown in {data.year}.</p>
        </div>
        <button
          className="button secondary"
          onClick={() =>
            download(
              `commitcity-${data.year}.csv`,
              'date,contributions\n' + data.days.map((d) => `${d.date},${d.count}`).join('\n'),
              'text/csv',
            )
          }
        >
          <Download size={16} /> Export CSV
        </button>
      </div>
      <div className="metrics-grid">
        <Metric
          title="Contributions"
          value={formatNum(s.total)}
          sub="GitHub calendar total"
          icon={Activity}
        />
        <Metric
          title="Daily average"
          value={s.average.toFixed(1)}
          sub="Per elapsed day"
          icon={TrendingUp}
        />
        <Metric
          title="Active days"
          value={s.active}
          sub={s.inactive + ' inactive days'}
          icon={CalendarDays}
        />
        <Metric
          title="Longest streak"
          value={s.longest + ' days'}
          sub={s.current + ' current streak'}
          icon={Flame}
        />
        <Metric
          title="Top weekday"
          value={bestDay}
          sub="By contribution count"
          icon={CalendarDays}
        />
        <Metric title="Top month" value={bestMonth} sub="By contribution count" icon={Trophy} />
      </div>
      <div className="view-grid">
        <section className="surface chart-card">
          <div className="section-heading">
            <h2>Contribution trend</h2>
            <Select
              label="Trend period"
              value={trend}
              onChange={setTrend}
              options={[
                { value: 'monthly', label: 'Monthly' },
                { value: 'weekly', label: 'Weekly' },
              ]}
            />
          </div>
          <div className="bar-chart">
            {(trend === 'monthly' ? s.months : s.weekly).map((n, i) => (
              <div className="bar-col" key={i}>
                <div className="bar-track">
                  <div
                    className="bar"
                    title={`${trend === 'monthly' ? monthNames[i] : 'Week ' + (i + 1)}: ${n} contributions`}
                    style={{ height: `${(n / max) * 100}%` }}
                  />
                </div>
                {(trend === 'monthly' || i % 5 === 0) && (
                  <span>{trend === 'monthly' ? monthNames[i] : i + 1}</span>
                )}
              </div>
            ))}
          </div>
        </section>
        <section className="surface chart-card">
          <h2>Year-over-year</h2>
          <p className="muted">
            Calendar totals for {data.year} and {data.year - 1}.
          </p>
          <div className="compare-values">
            <div>
              <span>{data.year}</span>
              <strong>{formatNum(s.total)}</strong>
            </div>
            <div>
              <span>{data.year - 1}</span>
              <strong>{previous ? formatNum(previous.total) : '—'}</strong>
            </div>
          </div>
          {previous ? (
            <p className="muted">
              {previous.total
                ? (((s.total - previous.total) / previous.total) * 100).toFixed(1) + '% change'
                : 'Previous year had no contributions.'}{' '}
              ·{' '}
              {data.year === new Date().getFullYear()
                ? 'Current year is incomplete.'
                : 'Full calendar years.'}
            </p>
          ) : (
            <button className="button secondary" disabled={busy} onClick={() => void compare()}>
              {busy ? 'Loading…' : 'Load previous year'}
            </button>
          )}
          {error && <p className="error">{error}</p>}
        </section>
      </div>
      <section className="surface chart-card">
        <h2>Contribution heatmap</h2>
        <Heatmap data={data} onSelect={onDay} />
      </section>
      <div className="view-grid">
        <section className="surface chart-card">
          <h2>Contribution breakdown</h2>
          <p className="muted">GitHub contributions are not the same as commits.</p>
          {Object.entries(data.categories).length ? (
            Object.entries(data.categories).map(([k, n]) => (
              <div className="data-row" key={k}>
                <span>{k}</span>
                <strong>{formatNum(n)}</strong>
              </div>
            ))
          ) : (
            <p className="muted">A breakdown is not available for this dataset.</p>
          )}
          {data.restricted > 0 && (
            <p className="muted">{data.restricted} restricted contributions (details hidden).</p>
          )}
        </section>
        <section className="surface chart-card">
          <h2>Repository languages</h2>
          <p className="muted">Primary language by visible repository, not contribution share.</p>
          {langs.slice(0, 8).map(([lang, n]) => (
            <div className="language-row" key={lang}>
              <span>{lang}</span>
              <div className="progress">
                <i style={{ width: `${(n / data.repos.length) * 100}%` }} />
              </div>
              <strong>{n}</strong>
            </div>
          ))}
        </section>
      </div>
      <section className="surface chart-card">
        <h2>Repository activity</h2>
        <p className="muted">
          Ranked by events in the limited recent activity feed, not annual contribution totals.
        </p>
        {Object.entries(
          data.activity.reduce<Record<string, number>>((m, a) => {
            m[a.repo] = (m[a.repo] || 0) + 1
            return m
          }, {}),
        )
          .sort((a, b) => b[1] - a[1])
          .slice(0, 8)
          .map(([r, n]) => (
            <div className="data-row" key={r}>
              <span>{r}</span>
              <strong>{n} events</strong>
            </div>
          ))}
        <p className="muted">Annual goal: {settings.yearly} contributions.</p>
      </section>
    </section>
  )
}
export function Repositories() {
  const { data, settings, update } = useStore(),
    [query, setQuery] = useState(''),
    [filter, setFilter] = useState('all'),
    [sort, setSort] = useState('updated')
  const order = settings.pinned
  const pins =
    data.demo && order.length === 0 && !settings.demoPinsSet
      ? data.repos.slice(0, 3).map((r) => r.id)
      : order
  const repos = data.repos
    .filter(
      (r) =>
        r.nameWithOwner.toLowerCase().includes(query.toLowerCase()) &&
        (filter === 'all' ||
          (filter === 'pinned' && pins.includes(r.id)) ||
          (filter === 'inactive' &&
            !r.archived &&
            Date.now() - Date.parse(r.pushedAt || r.updatedAt) > settings.inactiveDays * 86400000)),
    )
    .sort((a, b) =>
      sort === 'stars'
        ? b.stars - a.stars
        : sort === 'name'
          ? a.name.localeCompare(b.name)
          : Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
    )
  return (
    <section className="page-content">
      <div className="view-heading">
        <div>
          <h1>Repositories</h1>
          <p>Keep your favorite projects close and revisit neglected ones.</p>
        </div>
        <External className="button secondary" url="https://github.com">
          <Github size={17} /> Open GitHub <ArrowUpRight size={14} />
        </External>
      </div>
      <div className="filter-bar">
        <label className="search-field">
          <Search size={17} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a repository…"
          />
        </label>
        <Select
          label="Repository filter"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'All repositories' },
            { value: 'pinned', label: 'Pinned' },
            { value: 'inactive', label: 'Inactive projects' },
          ]}
        />
        <Select
          label="Sort repositories"
          value={sort}
          onChange={setSort}
          options={[
            { value: 'updated', label: 'Recently updated' },
            { value: 'stars', label: 'Most stars' },
            { value: 'name', label: 'Name A–Z' },
          ]}
        />
      </div>
      <div className="repo-grid">
        {repos.map((r) => (
          <RepoCard
            key={r.id}
            repo={r}
            demo={data.demo}
            pinned={pins.includes(r.id)}
            toggle={() =>
              update({
                demoPinsSet: true,
                pinned: pins.includes(r.id) ? pins.filter((id) => id !== r.id) : [...pins, r.id],
              })
            }
          />
        ))}
      </div>
      {!repos.length && (
        <Empty
          title="No repositories found"
          description="Try another filter or connect your GitHub account."
        />
      )}
      <p className="muted">
        {repos.length} visible repositories · inactive threshold: {settings.inactiveDays} days.
      </p>
    </section>
  )
}
export function Goals() {
  const { data, settings, update } = useStore(),
    s = stats(data.days),
    earned = achievements(data),
    history = settings.achievements
  return (
    <section className="page-content">
      <div className="view-heading">
        <div>
          <h1>Goals & achievements</h1>
          <p>Build steady habits. Every meaningful contribution counts.</p>
        </div>
        <Target size={29} />
      </div>
      <div className="goals-grid">
        {(
          [
            { key: 'daily', name: 'Daily goal', value: s.today },
            { key: 'weekly', name: 'Weekly goal', value: s.week },
            { key: 'monthly', name: 'Monthly goal', value: s.month },
            { key: 'yearly', name: 'Yearly goal', value: s.total },
          ] as const
        ).map((g) => (
          <div className="surface goal-card" key={g.key}>
            <div className="section-heading">
              <h2>{g.name}</h2>
              <Target size={18} />
            </div>
            <strong>
              {g.value}
              <small> / {settings[g.key]}</small>
            </strong>
            <div className="progress">
              <i style={{ width: Math.min(100, (g.value / settings[g.key]) * 100) + '%' }} />
            </div>
            <label>
              Target{' '}
              <input
                type="number"
                min="1"
                max="100000"
                value={settings[g.key]}
                onChange={(e) =>
                  update({ [g.key]: Math.min(100000, Math.max(1, Number(e.target.value) || 1)) })
                }
              />
            </label>
          </div>
        ))}
      </div>
      <h2 className="standalone-title">Milestones</h2>
      <div className="achievement-grid">
        {earned.map((a, i) => (
          <div
            className={
              'achievement ' + (a.earned || history.includes(a.name) ? 'earned' : 'locked')
            }
            key={a.name}
          >
            <div className="medal">
              {i === 1 ? <Code2 /> : i === 2 || i === 3 ? <Flame /> : <Trophy />}
            </div>
            <div>
              <h3>{a.name}</h3>
              <p>{a.description}</p>
              <small>{a.earned || history.includes(a.name) ? 'Unlocked' : 'Locked'}</small>
            </div>
          </div>
        ))}
      </div>
      <p className="muted">
        Daily, weekly and monthly progress uses the local calendar and selected year's data. Demo
        milestones are not saved to your account. Contributions include eligible commits, issues,
        PRs and reviews.
      </p>
    </section>
  )
}
export function Utilities() {
  const { settings, update } = useStore(),
    [query, setQuery] = useState(''),
    [task, setTask] = useState(''),
    [linkTitle, setLinkTitle] = useState(''),
    [linkUrl, setLinkUrl] = useState(''),
    [seconds, setSeconds] = useState(25 * 60),
    [running, setRunning] = useState(false),
    [minutes, setMinutes] = useState(25),
    [now, setNow] = useState(new Date()),
    [bookmarks, setBookmarks] = useState<{ title: string; url: string }[]>([])
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  useEffect(() => {
    if (!running) return
    const end = Date.now() + seconds * 1000
    const id = setInterval(() => {
      const n = Math.max(0, Math.ceil((end - Date.now()) / 1000))
      setSeconds(n)
      if (n === 0) setRunning(false)
    }, 250)
    return () => clearInterval(id)
  }, [running])
  const search = () => {
    if (query.trim())
      window.open(searchUrl(settings.searchEngine, query), '_blank', 'noopener,noreferrer')
  }
  const addLink = () => {
    const url = safeUrl(linkUrl)
    if (url && linkTitle.trim()) {
      update({ links: [...settings.links, { title: linkTitle.trim(), url }] })
      setLinkTitle('')
      setLinkUrl('')
    }
  }
  const loadBookmarks = async () => {
    if (!extension) return
    if (!(await chrome.permissions.request({ permissions: ['bookmarks'] }))) return
    const tree = await chrome.bookmarks.getTree(),
      out: { title: string; url: string }[] = []
    const traverse = (nodes: chrome.bookmarks.BookmarkTreeNode[]) =>
      nodes.forEach((n) => {
        if (n.url && safeUrl(n.url)) out.push({ title: n.title || n.url, url: n.url })
        if (n.children) traverse(n.children)
      })
    traverse(tree)
    setBookmarks(out.slice(0, 50))
  }
  const move = (i: number, d: number) => {
    const w = [...settings.widgets]
    if (i + d < 0 || i + d >= w.length) return
    ;[w[i], w[i + d]] = [w[i + d], w[i]]
    update({ widgets: w })
  }
  const widgetContent: Record<string, React.ReactNode> = {
    clock: (
      <>
        <div className="clock-display">
          {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </div>
        <p>
          {now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
        </p>
      </>
    ),
    search: (
      <form
        className="inline-form"
        onSubmit={(e) => {
          e.preventDefault()
          search()
        }}
      >
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search the web"
        />
        <button className="button primary">
          <Search size={16} />
        </button>
      </form>
    ),
    links: (
      <>
        <div className="quicklinks">
          {settings.links.map((l, i) => (
            <div key={i}>
              <External url={l.url}>
                <Link2 size={15} /> {l.title}
                <ArrowUpRight size={13} />
              </External>
              <IconButton
                label="Delete link"
                onClick={() => update({ links: settings.links.filter((_, j) => j !== i) })}
              >
                <XIcon />
              </IconButton>
            </div>
          ))}
        </div>
        <form
          className="link-form"
          onSubmit={(e) => {
            e.preventDefault()
            addLink()
          }}
        >
          <input
            placeholder="Link name"
            value={linkTitle}
            onChange={(e) => setLinkTitle(e.target.value)}
          />
          <input
            placeholder="https://…"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
          />
          <button className="button secondary">
            <Plus size={15} /> Add link
          </button>
        </form>
      </>
    ),
    notes: (
      <textarea
        aria-label="Personal notes"
        rows={5}
        value={settings.notes}
        placeholder="Capture a thought…"
        onChange={(e) => update({ notes: e.target.value })}
      />
    ),
    tasks: (
      <>
        <div className="task-list">
          {settings.tasks.map((t) => (
            <div key={t.id}>
              <label>
                <input
                  type="checkbox"
                  checked={t.done}
                  onChange={() =>
                    update({
                      tasks: settings.tasks.map((x) =>
                        x.id === t.id ? { ...x, done: !x.done } : x,
                      ),
                    })
                  }
                />
                <span className={t.done ? 'done' : ''}>{t.text}</span>
              </label>
              <IconButton
                label="Delete task"
                onClick={() => update({ tasks: settings.tasks.filter((x) => x.id !== t.id) })}
              >
                <Trash2 size={14} />
              </IconButton>
            </div>
          ))}
        </div>
        <form
          className="inline-form"
          onSubmit={(e) => {
            e.preventDefault()
            if (task.trim()) {
              update({
                tasks: [
                  ...settings.tasks,
                  { id: crypto.randomUUID(), text: task.trim(), done: false },
                ],
              })
              setTask('')
            }
          }}
        >
          <input value={task} onChange={(e) => setTask(e.target.value)} placeholder="Add a task" />
          <button className="button primary">
            <Plus size={16} />
          </button>
        </form>
      </>
    ),
    focus: (
      <>
        <div className="clock-display">
          {String(Math.floor(seconds / 60)).padStart(2, '0')}:
          {String(seconds % 60).padStart(2, '0')}
        </div>
        <div className="inline-form">
          <button className="button primary" onClick={() => setRunning(!running)}>
            {running ? <Pause size={16} /> : <Play size={16} />} {running ? 'Pause' : 'Start'}
          </button>
          <IconButton
            label="Reset timer"
            onClick={() => {
              setRunning(false)
              setSeconds(minutes * 60)
            }}
          >
            <RotateCcw size={18} />
          </IconButton>
          <Select
            value={String(minutes)}
            label="Timer duration"
            onChange={(v) => {
              setMinutes(+v)
              setRunning(false)
              setSeconds(+v * 60)
            }}
            options={[15, 25, 45, 60].map((n) => ({ value: String(n), label: n + ' min' }))}
          />
        </div>
      </>
    ),
    bookmarks: (
      <>
        <button
          className="button secondary"
          onClick={() => void loadBookmarks()}
          disabled={!extension}
        >
          <Bookmark size={16} /> {bookmarks.length ? 'Reload bookmarks' : 'Allow bookmarks access'}
        </button>
        {!extension && <p className="muted">Available when installed in Chrome.</p>}
        {bookmarks.map((b) => (
          <External key={b.url} className="bookmark" url={b.url}>
            {b.title}
            <ArrowUpRight size={13} />
          </External>
        ))}
      </>
    ),
  }
  const names: Record<string, string> = {
    clock: 'Local time',
    search: 'Web search',
    links: 'Quick links',
    notes: 'Notes',
    tasks: 'Daily tasks',
    focus: 'Focus timer',
    bookmarks: 'Bookmarks',
  }
  return (
    <section className="page-content">
      <div className="view-heading">
        <div>
          <h1>Developer utilities</h1>
          <p>A little space for everything else.</p>
        </div>
        <Select
          label="Widget size"
          value={settings.widgetSize}
          onChange={(v) => update({ widgetSize: v as 'compact' | 'comfortable' })}
          options={[
            { value: 'comfortable', label: 'Comfortable' },
            { value: 'compact', label: 'Compact' },
          ]}
        />
      </div>
      <div className={'widget-grid ' + settings.widgetSize}>
        {settings.widgets.map((w, i) => (
          <section className="surface widget" key={w}>
            <div className="section-heading">
              <h2>{names[w]}</h2>
              <div className="widget-controls">
                <IconButton
                  label="Move widget earlier"
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                >
                  <GripVertical size={15} />
                </IconButton>
                <IconButton
                  label="Move widget later"
                  disabled={i === settings.widgets.length - 1}
                  onClick={() => move(i, 1)}
                >
                  <ChevronDown size={15} />
                </IconButton>
                <IconButton
                  label="Hide widget"
                  onClick={() => update({ widgets: settings.widgets.filter((v) => v !== w) })}
                >
                  <XIcon />
                </IconButton>
              </div>
            </div>
            {widgetContent[w]}
          </section>
        ))}
      </div>
      <div className="filter-bar">
        {Object.keys(names)
          .filter((w) => !settings.widgets.includes(w))
          .map((w) => (
            <button
              className="button secondary"
              key={w}
              onClick={() => update({ widgets: [...settings.widgets, w] })}
            >
              <Plus size={14} /> {names[w]}
            </button>
          ))}
      </div>
    </section>
  )
}
function XIcon() {
  return <span aria-hidden="true">×</span>
}
export function searchUrl(engine: string, q: string) {
  return (
    (engine === 'duckduckgo'
      ? 'https://duckduckgo.com/?q='
      : engine === 'bing'
        ? 'https://www.bing.com/search?q='
        : 'https://www.google.com/search?q=') + encodeURIComponent(q)
  )
}
