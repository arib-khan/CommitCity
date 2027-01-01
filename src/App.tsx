import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Building2,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  Check,
  Clock,
  Code2,
  Command,
  Compass,
  Download,
  Flame,
  Github,
  Layers3,
  LayoutGrid,
  Maximize,
  Minimize,
  Minus,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings2,
  Sparkles,
  Sun,
  Target,
  Trophy,
  UserRound,
  WifiOff,
  Map,
  Ellipsis,
  Pin,
} from 'lucide-react'
import { useStore } from './store'
import {
  stats,
  formatNum,
  formatDate,
  dateKey,
  THEMES,
  getCycle,
  achievements,
  CURRENT_YEAR,
} from './model'
import type { Day, ThemeName, View } from './types'
import type { CityAction } from './City'
import {
  Analytics,
  Repositories,
  Goals,
  Utilities,
  RepoCard,
  ActivityList,
  searchUrl,
} from './Views'
import { ConnectModal, SettingsModal, ThemePicker } from './Settings'
import { IconButton, Modal, Select } from './ui'
const City = lazy(() => import('./City'))
type Popup = 'connect' | 'settings' | 'themes' | 'command' | 'notifications' | 'onboarding' | null
const nav = [
  { key: 'city', name: 'My city', Icon: Building2 },
  { key: 'analytics', name: 'Analytics', Icon: ChartNoAxesColumnIncreasing },
  { key: 'repositories', name: 'Repositories', Icon: Code2 },
  { key: 'goals', name: 'Goals', Icon: Target },
  { key: 'utilities', name: 'Utilities', Icon: LayoutGrid },
] as const
const formatClock = (d: Date) =>
  d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
function App() {
  const {
    ready,
    settings: s,
    data,
    year,
    connected,
    loading,
    error,
    view,
    onboarded,
    init,
    update,
    setYear,
    refresh,
    setView,
    finish,
  } = useStore()
  const [popup, setPopup] = useState<Popup>(null),
    [sidebarCollapsed, setSidebarCollapsed] = useState(
      () => matchMedia('(max-width: 700px)').matches,
    ),
    [onboardingConnection, setOnboardingConnection] = useState(false),
    [selected, setSelected] = useState<Day | null>(null),
    [settingsSection, setSettingsSection] = useState('Appearance'),
    [time, setTime] = useState(new Date()),
    [cameraAction, setCameraAction] = useState<{ action: CityAction; id: number } | null>(null),
    [full, setFull] = useState(false),
    [filter, setFilter] = useState('All'),
    [drag, setDrag] = useState<string | null>(null),
    [onboardingStep, setOnboardingStep] = useState(0)
  const cityRef = useRef<HTMLDivElement>(null),
    initialized = useRef(false)
  useEffect(() => {
    if (!initialized.current) {
      initialized.current = true
      void init()
    }
  }, [init])
  useEffect(() => {
    const id = setInterval(() => setTime(new Date()), 30000)
    return () => clearInterval(id)
  }, [])
  useEffect(() => {
    const dark =
      s.mode === 'dark' ||
      (s.mode === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
    document.documentElement.dataset.mode = dark ? 'dark' : 'light'
    document.documentElement.dataset.reduced = String(s.reducedMotion)
  }, [s.mode, s.reducedMotion])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && matchMedia('(max-width: 700px)').matches) setSidebarCollapsed(true)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPopup((p) => (p === 'command' ? null : 'command'))
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  useEffect(() => {
    const onFullscreen = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onFullscreen)
    return () => document.removeEventListener('fullscreenchange', onFullscreen)
  }, [])
  useEffect(() => {
    if (!data.demo && data.fetchedAt) {
      const earned = achievements(data)
        .filter((a) => a.earned)
        .map((a) => a.name)
      const next = [...new Set([...s.achievements, ...earned])]
      if (next.length > s.achievements.length) update({ achievements: next })
    }
  }, [data, s.achievements, update])
  const metrics = useMemo(() => stats(data.days), [data.days])
  const pinnedIds =
    s.pinned.length || s.demoPinsSet
      ? s.pinned
      : data.demo
        ? data.repos.slice(0, 3).map((r) => r.id)
        : []
  const pinned = pinnedIds.flatMap((id) => data.repos.filter((r) => r.id === id))
  const years = Array.from(
    {
      length: Math.max(
        1,
        CURRENT_YEAR -
          Math.max(
            2008,
            data.demo
              ? CURRENT_YEAR - 5
              : Number(data.profile.createdAt.slice(0, 4)) || CURRENT_YEAR - 5,
          ) +
          1,
      ),
    },
    (_, i) => CURRENT_YEAR - i,
  )
  if (!years.includes(year)) years.push(year)
  const openSettings = (section = 'Appearance') => {
    setSettingsSection(section)
    setPopup('settings')
  }
  const camera = (action: CityAction) => setCameraAction({ action, id: Date.now() })
  const fullscreen = async () => {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await cityRef.current?.requestFullscreen().catch(() => setFull(false))
  }
  const onExport = (type: 'export' | 'transparent' | 'poster') => {
    setView('city')
    if (s.graphics === '2d') update({ graphics: 'auto' })
    setTimeout(() => camera(type), 600)
  }
  const onDay = (d: Day) => setSelected(d)
  const pinToggle = (id: string) =>
    update({
      demoPinsSet: true,
      pinned: pinnedIds.includes(id) ? pinnedIds.filter((v) => v !== id) : [...pinnedIds, id],
    })
  const movePin = (target: string) => {
    if (drag && drag !== target) {
      const p = [...pinnedIds],
        from = p.indexOf(drag),
        to = p.indexOf(target)
      if (from >= 0 && to >= 0) {
        p.splice(from, 1)
        p.splice(to, 0, drag)
        update({ pinned: p, demoPinsSet: true })
      }
    }
    setDrag(null)
  }
  const greeting =
    time.getHours() < 12 ? 'Good morning' : time.getHours() < 18 ? 'Good afternoon' : 'Good evening'
  const cycle = getCycle(s.cycle, time.getHours()),
    displayName = connected
      ? data.profile.name?.split(' ')[0] || data.profile.login || 'Developer'
      : 'Developer'
  const activityNotice = data.demo
    ? 'Sample activity'
    : loading
      ? 'Syncing…'
      : data.fetchedAt
        ? 'Last synced ' +
          new Date(data.fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : 'Not synced'
  const stale =
    connected &&
    !!data.fetchedAt &&
    year === CURRENT_YEAR &&
    Date.now() - data.fetchedAt > 60 * 60000
  const status = error
    ? 'Offline / sync error'
    : data.demo
      ? 'Demo mode'
      : loading
        ? 'Syncing'
        : connected
          ? stale
            ? 'Cached · stale'
            : 'Connected'
          : 'Not connected'
  return (
    <div className={`app-shell ${sidebarCollapsed ? 'sidebar-collapsed' : 'sidebar-expanded'}`}>
      <button
        className="mobile-sidebar-toggle"
        aria-label="Open navigation"
        onClick={() => setSidebarCollapsed(false)}
      >
        <PanelLeftOpen size={21} />
      </button>
      {!sidebarCollapsed && (
        <button
          className="sidebar-scrim"
          aria-label="Close navigation"
          onClick={() => setSidebarCollapsed(true)}
        />
      )}
      <aside className="workspace-sidebar" aria-label="Workspace sidebar">
        <div className="sidebar-brand-row">
          <button className="brand" onClick={() => setView('city')} aria-label="CommitCity home">
            <img src="./icons/icon48.png" alt="" />
            <span>
              Commit<span className="brand-accent">City</span>
            </span>
          </button>
          <IconButton
            label={sidebarCollapsed ? 'Expand navigation' : 'Collapse navigation'}
            onClick={() => setSidebarCollapsed((v) => !v)}
          >
            {sidebarCollapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
          </IconButton>
        </div>
        <section className="sidebar-profile">
          <button
            className="avatar profile-avatar"
            title="Account"
            aria-label="Account"
            onClick={() => (connected ? openSettings('Account') : setPopup('connect'))}
          >
            {data.profile.avatarUrl && connected ? (
              <img src={data.profile.avatarUrl} alt="GitHub profile photo" />
            ) : (
              <UserRound size={sidebarCollapsed ? 21 : 36} />
            )}
          </button>
          <div className="profile-identity">
            <strong>
              {connected ? data.profile.name || data.profile.login || 'Developer' : 'Developer'}
            </strong>
            <small>{connected ? '@' + data.profile.login : 'Your GitHub workspace'}</small>
          </div>
          <div className="profile-streak">
            <Flame size={16} />
            <strong>{metrics.current} day streak</strong>
            <span>Best {metrics.longest}</span>
          </div>
          <button
            className={'connect-status ' + (connected ? 'connected' : '')}
            onClick={() => (connected ? openSettings('Account') : setPopup('connect'))}
            aria-label={status}
            title={status}
          >
            <Github size={16} />
            <span>{status}</span>
            <i />
          </button>
        </section>
        <button
          className="command-trigger"
          onClick={() => setPopup('command')}
          title="Search anything"
          aria-label="Search anything"
        >
          <Search size={17} />
          <span>Search anything...</span>
          <kbd>
            <Command size={12} /> K
          </kbd>
        </button>
        <nav className="sidebar-nav" aria-label="Dashboard navigation">
          {nav.map(({ key, name, Icon }) => (
            <button
              key={key}
              className={view === key ? 'selected' : ''}
              aria-label={name}
              title={name}
              aria-current={view === key ? 'page' : undefined}
              onClick={() => {
                setView(key)
                if (matchMedia('(max-width: 700px)').matches) setSidebarCollapsed(true)
              }}
            >
              <Icon size={19} />
              <span>{name}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-year">
          <span>Contribution year</span>
          <Select
            label="Select contribution year"
            value={String(year)}
            onChange={(v) => void setYear(+v)}
            options={years.map((y) => ({ label: String(y), value: String(y) }))}
          />
        </div>
        <div className="sidebar-tools">
          <IconButton label="Notifications" onClick={() => setPopup('notifications')}>
            <Bell size={19} />
          </IconButton>
          <IconButton label="Settings" onClick={() => openSettings()}>
            <Settings2 size={19} />
          </IconButton>
          <IconButton
            label={s.mode === 'light' ? 'Dark interface' : 'Light interface'}
            onClick={() => update({ mode: s.mode === 'light' ? 'dark' : 'light' })}
          >
            {s.mode === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </IconButton>
          <span className="sidebar-clock">
            <Clock size={14} /> {formatClock(time)}
          </span>
        </div>
        {view === 'city' && s.left && !sidebarCollapsed && (
          <div className="sidebar-city-stats">
            <div className="stats-pair">
              <div>
                <div>
                  <CalendarDays size={15} /> Today
                </div>
                <strong>{metrics.today}</strong>
                <small>contributions</small>
              </div>
              <div>
                <div>
                  <Activity size={15} /> {year}
                </div>
                <strong>{formatNum(metrics.total)}</strong>
                <small>contributions</small>
              </div>
            </div>
            <section className="goal-mini">
              <div className="section-heading">
                <h2>
                  <Target size={16} /> Daily goal
                </h2>
                <button className="plain-button" onClick={() => setView('goals')}>
                  View <ArrowUpRight size={12} />
                </button>
              </div>
              <div className="goal-line">
                <strong>
                  {metrics.today}
                  <span> / {s.daily}</span>
                </strong>
                <small>{Math.min(100, Math.round((metrics.today / s.daily) * 100))}%</small>
              </div>
              <div className="progress">
                <i style={{ width: Math.min(100, (metrics.today / s.daily) * 100) + '%' }} />
              </div>
              <p>
                {metrics.today >= s.daily
                  ? 'Goal achieved. Nice work!'
                  : `${Math.max(0, s.daily - metrics.today)} more to reach your goal.`}
              </p>
            </section>
            <section className="pinned-section">
              <div className="section-heading">
                <h2>
                  <Pin size={15} /> Pinned projects
                </h2>
                <IconButton label="Manage repositories" onClick={() => setView('repositories')}>
                  <Plus size={16} />
                </IconButton>
              </div>
              <div className="pinned-list">
                {pinned.map((r) => (
                  <div
                    draggable
                    onDragStart={() => setDrag(r.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => movePin(r.id)}
                    onDragEnd={() => setDrag(null)}
                    key={r.id}
                  >
                    <RepoCard
                      repo={r}
                      demo={data.demo}
                      compact
                      pinned
                      toggle={() => pinToggle(r.id)}
                    />
                  </div>
                ))}
              </div>
              {!pinned.length && <p className="small-empty">Pin repositories to see them here.</p>}
              <button
                className="button ghost sidebar-button"
                onClick={() => setView('repositories')}
              >
                All repositories <ArrowRight size={14} />
              </button>
            </section>
          </div>
        )}
      </aside>
      <div className="workspace-content">
        {error && (
          <div className="sync-warning" role="status">
            <WifiOff size={16} />
            <span>
              {error} {data.fetchedAt && !data.demo ? 'Showing cached data.' : ''}
            </span>
            <button
              className="plain-button"
              onClick={() => (connected ? void refresh() : setPopup('connect'))}
            >
              {connected ? 'Retry' : 'Connect'}
            </button>
          </div>
        )}
        {view === 'city' ? (
          <main
            className={'dashboard ' + (!s.right ? 'no-right' : '')}
            aria-busy={!ready || loading}
          >
            <section className="city-column">
              <div className="city-heading">
                <div>
                  <div className="eyebrow">
                    <span className="live-dot" /> CONTRIBUTION CITY
                  </div>
                  <h1>
                    {greeting}, {displayName}
                    <span>.</span>
                  </h1>
                  <p>Every contribution leaves a mark.</p>
                </div>
                <div className="heading-actions">
                  <IconButton
                    label={s.left ? 'Hide sidebar statistics' : 'Show sidebar statistics'}
                    onClick={() => update({ left: !s.left })}
                  >
                    {s.left ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
                  </IconButton>
                  <IconButton
                    label={s.right ? 'Collapse right sidebar' : 'Expand right sidebar'}
                    onClick={() => update({ right: !s.right })}
                  >
                    {s.right ? <PanelRightClose size={18} /> : <PanelRightOpen size={18} />}
                  </IconButton>
                  <IconButton
                    label="Refresh GitHub data"
                    disabled={loading}
                    onClick={() => (connected ? void refresh() : setPopup('connect'))}
                  >
                    <RefreshCw size={17} className={loading ? 'spin' : ''} />
                  </IconButton>
                </div>
              </div>
              <div ref={cityRef} className={'city-panel ' + (full ? 'fullscreen' : '')}>
                <div className="city-toolbar">
                  <div className="city-toolbar-label">
                    <div className="city-marker">
                      <Layers3 size={19} />
                    </div>
                    <div>
                      <strong>{s.theme}</strong>
                      <small>
                        {year} district map · {data.demo ? 'Demo' : 'Live data'}
                      </small>
                    </div>
                  </div>
                  <div className="city-toolbar-actions">
                    <button className="button secondary small" onClick={() => setPopup('themes')}>
                      <Palette size={16} /> <span>Themes</span>
                    </button>
                    <Select
                      label="Day night cycle"
                      value={s.cycle}
                      onChange={(v) => update({ cycle: v as typeof s.cycle })}
                      options={[
                        { label: 'Auto', value: 'auto' },
                        { label: 'Morning', value: 'morning' },
                        { label: 'Day', value: 'afternoon' },
                        { label: 'Sunset', value: 'sunset' },
                        { label: 'Night', value: 'night' },
                      ]}
                    />
                    <IconButton label="Visualization settings" onClick={() => openSettings('City')}>
                      <Settings2 size={17} />
                    </IconButton>
                    <IconButton label="Export city" onClick={() => camera('export')}>
                      <Download size={18} />
                    </IconButton>
                  </div>
                </div>
                <div className="scene-wrap">
                  <div className="scene-overlay-top">
                    <span className="scene-tag">
                      <span className="live-dot" />{' '}
                      {cycle === 'night'
                        ? 'Night lights'
                        : cycle === 'sunset'
                          ? 'Golden hour'
                          : cycle === 'morning'
                            ? 'Morning light'
                            : 'Daylight'}
                    </span>
                    <span className="scene-tag scene-tag-right">{metrics.active} active days</span>
                  </div>
                  <Suspense
                    fallback={
                      <div className="scene-loading">
                        <Building2 size={38} />
                        <span>Constructing your city…</span>
                      </div>
                    }
                  >
                    <City
                      data={data}
                      settings={s}
                      cameraAction={cameraAction}
                      onHandled={(id) => setCameraAction((prev) => (prev?.id === id ? null : prev))}
                      onSelect={onDay}
                    />
                  </Suspense>
                  <div className="scene-controls">
                    <IconButton label="Zoom in" onClick={() => camera('zoom-in')}>
                      <Plus size={19} />
                    </IconButton>
                    <IconButton label="Zoom out" onClick={() => camera('zoom-out')}>
                      <Minus size={19} />
                    </IconButton>
                    <span />
                    <IconButton label="Reset camera" onClick={() => camera('reset')}>
                      <RotateCcw size={16} />
                    </IconButton>
                    <IconButton
                      label="Toggle camera view"
                      onClick={() =>
                        update({
                          camera:
                            s.camera === 'isometric'
                              ? 'top'
                              : s.camera === 'top'
                                ? 'perspective'
                                : 'isometric',
                        })
                      }
                    >
                      <Compass size={19} />
                    </IconButton>
                    <IconButton
                      label={full ? 'Exit fullscreen' : 'Fullscreen'}
                      onClick={() => void fullscreen()}
                    >
                      {full ? <Minimize size={17} /> : <Maximize size={17} />}
                    </IconButton>
                  </div>
                  <div className="scene-bottom">
                    <span>
                      <Compass size={15} />{' '}
                      {s.camera === 'top'
                        ? 'Top-down'
                        : s.camera === 'perspective'
                          ? 'Low-angle'
                          : 'Isometric'}{' '}
                      view
                    </span>
                    <span>Drag to orbit · Scroll to zoom</span>
                  </div>
                </div>
                <div className="city-footer">
                  <div className="city-legend">
                    <span>Contribution intensity</span>
                    <div className="legend-colors">
                      {[0, 1, 2, 3, 4].map((i) => (
                        <i
                          key={i}
                          style={{
                            background:
                              i === 0 ? 'var(--plot-empty)' : THEMES[s.theme].colors[i - 1],
                          }}
                        />
                      ))}
                    </div>
                    <small>0 → 13+</small>
                  </div>
                  <button
                    className="plain-button"
                    onClick={() => update({ graphics: s.graphics === '2d' ? 'auto' : '2d' })}
                  >
                    <Map size={15} /> {s.graphics === '2d' ? '3D city' : '2D heatmap'}
                  </button>
                </div>
              </div>
              <div className="city-summary">
                <div>
                  <div>
                    <Activity size={16} /> Total contributions
                  </div>
                  <strong>{formatNum(metrics.total)}</strong>
                  <small>in {year}</small>
                </div>
                <div>
                  <div>
                    <Building2 size={16} /> Buildings raised
                  </div>
                  <strong>{metrics.active}</strong>
                  <small>active days</small>
                </div>
                <div>
                  <div>
                    <Flame size={16} /> Longest streak
                  </div>
                  <strong>
                    {metrics.longest}
                    <span> days</span>
                  </strong>
                  <small>personal best this year</small>
                </div>
              </div>
              {!connected && (
                <div className="demo-banner">
                  <div className="demo-banner-icon">
                    <Sparkles size={20} />
                  </div>
                  <div>
                    <strong>
                      {onboarded ? 'Make it your own' : 'Build your own developer city'}
                    </strong>
                    <p>
                      You’re viewing a sample city. Connect GitHub to see your real contributions.
                    </p>
                  </div>
                  <button
                    className="button primary"
                    onClick={() =>
                      onboarded
                        ? setPopup('connect')
                        : (setOnboardingStep(0), setPopup('onboarding'))
                    }
                  >
                    {onboarded ? 'Connect GitHub' : 'Get started'} <ArrowRight size={15} />
                  </button>
                </div>
              )}
            </section>
            {s.right && (
              <aside className="right-sidebar">
                <div className="right-heading">
                  <div>
                    <div className="eyebrow">
                      <span className="live-dot" /> GITHUB FEED
                    </div>
                    <h2>Recent activity</h2>
                  </div>
                  <IconButton
                    label="Open GitHub activity feed"
                    onClick={() =>
                      window.open('https://github.com', '_blank', 'noopener,noreferrer')
                    }
                  >
                    <ArrowUpRight size={18} />
                  </IconButton>
                </div>
                <div className="feed-status">
                  <span className="status-dot" />
                  {activityNotice}
                </div>
                <div className="feed-tabs">
                  {['All', 'Commit', 'Pull request', 'Issue'].map((t) => (
                    <button
                      className={filter === t ? 'active' : ''}
                      onClick={() => setFilter(t)}
                      key={t}
                    >
                      {t === 'Pull request'
                        ? 'PRs'
                        : t === 'Commit'
                          ? 'Commits'
                          : t === 'Issue'
                            ? 'Issues'
                            : t}
                    </button>
                  ))}
                </div>
                <ActivityList data={data} filter={filter} limit={7} />
                <button
                  className="button ghost sidebar-button"
                  onClick={() => window.open('https://github.com', '_blank', 'noopener,noreferrer')}
                >
                  View on GitHub <ArrowUpRight size={15} />
                </button>
                <section className="activity-summary">
                  <div className="section-heading">
                    <h2>Activity overview</h2>
                    <IconButton label="Analytics" onClick={() => setView('analytics')}>
                      <Ellipsis size={19} />
                    </IconButton>
                  </div>
                  <p className="muted">Contribution days in {year}</p>
                  <div className="donut-wrap">
                    <div
                      className="donut"
                      style={{
                        background: `conic-gradient(var(--accent) 0 ${(metrics.active / Math.max(1, data.days.length)) * 100}%, var(--track) 0 100%)`,
                      }}
                    >
                      <div>
                        <strong>
                          {data.days.length
                            ? Math.round((metrics.active / data.days.length) * 100)
                            : 0}
                          %
                        </strong>
                        <small>active</small>
                      </div>
                    </div>
                    <div className="donut-legend">
                      <span>
                        <i /> Active <strong>{metrics.active}</strong>
                      </span>
                      <span>
                        <i /> Inactive <strong>{metrics.inactive}</strong>
                      </span>
                    </div>
                  </div>
                </section>
                <div className="insight-card">
                  <div>
                    <Trophy size={18} />
                    <strong>Keep building.</strong>
                  </div>
                  <p>Consistency matters more than volume. Make something meaningful today.</p>
                  <button className="plain-button" onClick={() => setView('goals')}>
                    Explore milestones <ArrowRight size={14} />
                  </button>
                </div>
              </aside>
            )}
          </main>
        ) : view === 'analytics' ? (
          <Analytics onDay={onDay} />
        ) : view === 'repositories' ? (
          <Repositories />
        ) : view === 'goals' ? (
          <Goals />
        ) : (
          <Utilities />
        )}
        <footer className="app-footer">
          <span>
            CommitCity <i /> Turn your code into a city.
          </span>
          <span>
            {data.demo
              ? 'Demo data · Not connected to GitHub'
              : data.fetchedAt
                ? `Last synced ${new Date(data.fetchedAt).toLocaleString()}`
                : 'Waiting for data'}{' '}
            · Local-first{' '}
            <button className="plain-button" onClick={() => openSettings('Privacy')}>
              Privacy
            </button>
          </span>
        </footer>
      </div>
      {selected && (
        <Modal
          title={formatDate(selected.date)}
          subtitle={
            selected.date > dateKey() ? 'Future plot' : `${selected.count} GitHub contributions`
          }
          onClose={() => setSelected(null)}
        >
          <div className="day-count">
            <Building2 size={30} />
            <strong>{selected.count}</strong>
            <span>contributions</span>
          </div>
          <h3>Available activity</h3>
          <ActivityList data={data} day={selected.date} limit={20} />
          <p className="muted">
            GitHub’s calendar includes eligible contributions beyond commits. Recent events are
            limited and cannot be treated as a full day-level breakdown.
          </p>
        </Modal>
      )}
      {popup === 'connect' && (
        <ConnectModal
          onClose={() => {
            setPopup(onboardingConnection ? 'onboarding' : null)
            if (onboardingConnection) {
              setOnboardingStep(2)
              setOnboardingConnection(false)
            }
          }}
          finishOnConnect={!onboardingConnection}
        />
      )}
      {popup === 'settings' && (
        <SettingsModal
          initial={settingsSection}
          onConnect={() => setPopup('connect')}
          onClose={() => setPopup(null)}
          onExport={onExport}
        />
      )}
      {popup === 'themes' && (
        <Modal
          title="Choose your city style"
          subtitle="Give your architectural model a new personality."
          onClose={() => setPopup(null)}
          wide
        >
          <ThemePicker
            value={s.theme}
            onChange={(theme) => update({ theme, color: '', background: '' })}
          />
          <button className="button primary full" onClick={() => setPopup(null)}>
            Done <Check size={16} />
          </button>
        </Modal>
      )}
      {popup === 'command' && (
        <CommandPalette
          onClose={() => setPopup(null)}
          onSettings={() => openSettings()}
          onThemes={() => setPopup('themes')}
          onFullscreen={() => {
            setPopup(null)
            void fullscreen()
          }}
          onConnect={() => setPopup('connect')}
        />
      )}
      {popup === 'notifications' && (
        <Modal
          title="Notifications"
          subtitle="Your local reminder preferences and synchronization status."
          onClose={() => setPopup(null)}
        >
          <div className="notice">
            <Bell size={21} />
            <div>
              <strong>
                {s.reminder ||
                s.streakReminder ||
                s.goalNotice ||
                s.weeklyNotice ||
                s.inactiveNotice
                  ? 'Reminders enabled'
                  : 'Reminders are off'}
              </strong>
              <p>
                {s.reminder ||
                s.streakReminder ||
                s.goalNotice ||
                s.weeklyNotice ||
                s.inactiveNotice
                  ? 'Manage your notification schedule.'
                  : 'Choose reminders to help build a consistent contribution habit.'}
              </p>
            </div>
          </div>
          {data.warnings.map((w) => (
            <p key={w} className="muted">
              {w}
            </p>
          ))}
          <button className="button primary full" onClick={() => openSettings('Notifications')}>
            Notification settings
          </button>
        </Modal>
      )}
      {popup === 'onboarding' && (
        <Modal
          title={
            [
              'Welcome to CommitCity',
              'Connect your account',
              'Choose your architecture',
              'Set your daily goal',
              'Pin favorite projects',
              'Your city is ready',
            ][onboardingStep]
          }
          subtitle="Turn your code into a city."
          onClose={() => setPopup(null)}
          wide
        >
          <div className="onboarding-progress">
            {Array.from({ length: 6 }, (_, i) => (
              <i key={i} className={i <= onboardingStep ? 'complete' : ''} />
            ))}
          </div>
          {onboardingStep === 0 ? (
            <div className="onboarding-hero">
              <img src="./icons/icon128.png" alt="CommitCity logo" />
              <h2>Every line of code has a home.</h2>
              <p>
                Build a skyline from your contributions, discover patterns, and celebrate steady
                progress.
              </p>
            </div>
          ) : onboardingStep === 1 ? (
            <div className="onboarding-hero">
              <Github size={44} />
              <h2>{connected ? 'Account successfully connected' : 'Import your GitHub history'}</h2>
              <p>
                {connected
                  ? 'Your current-year calendar is ready.'
                  : 'Connect securely or continue with clearly labeled sample data.'}
              </p>
              <button
                className="button primary"
                onClick={() => {
                  setOnboardingConnection(true)
                  setPopup('connect')
                }}
              >
                {connected ? 'Reconnect' : 'Connect GitHub'}
              </button>
            </div>
          ) : onboardingStep === 2 ? (
            <ThemePicker
              value={s.theme}
              onChange={(theme) => update({ theme, color: '', background: '' })}
            />
          ) : onboardingStep === 3 ? (
            <div className="onboarding-hero">
              <Target size={43} />
              <h2>Start with a realistic target</h2>
              <label className="field-label">
                Daily contributions{' '}
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={s.daily}
                  onChange={(e) =>
                    update({ daily: Math.max(1, Math.min(100, +e.target.value || 1)) })
                  }
                />
              </label>
            </div>
          ) : onboardingStep === 4 ? (
            <div className="repo-grid onboarding-repos">
              {data.repos.slice(0, 8).map((r) => (
                <RepoCard
                  key={r.id}
                  repo={r}
                  demo={data.demo}
                  pinned={pinnedIds.includes(r.id)}
                  compact
                  toggle={() => pinToggle(r.id)}
                />
              ))}
            </div>
          ) : (
            <motion.div
              className="onboarding-hero"
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
            >
              <Building2 size={46} />
              <h2>Welcome to your skyline.</h2>
              <p>
                Explore your city, select buildings, and make progress one meaningful contribution
                at a time.
              </p>
            </motion.div>
          )}
          <div className="onboarding-actions">
            <button
              className="button secondary"
              disabled={onboardingStep === 0}
              onClick={() => setOnboardingStep((i) => i - 1)}
            >
              Back
            </button>
            <button
              className="button primary"
              onClick={() => {
                if (onboardingStep === 5) {
                  finish()
                  setPopup(null)
                } else setOnboardingStep((i) => i + 1)
              }}
            >
              {onboardingStep === 5
                ? 'Enter city'
                : onboardingStep === 1 && !connected
                  ? 'Continue in demo'
                  : 'Continue'}{' '}
              <ArrowRight size={16} />
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
function CommandPalette({
  onClose,
  onSettings,
  onThemes,
  onFullscreen,
  onConnect,
}: {
  onClose: () => void
  onSettings: () => void
  onThemes: () => void
  onFullscreen: () => void
  onConnect: () => void
}) {
  const { data, settings, update, setView, setYear, refresh, connected } = useStore(),
    [query, setQuery] = useState(''),
    [index, setIndex] = useState(0)
  type Cmd = { name: string; description: string; action: () => void }
  const cmds: Cmd[] = [
    ...nav.map((n) => ({
      name: n.name,
      description: 'Navigate',
      action: () => setView(n.key as View),
    })),
    { name: 'Settings', description: 'Preferences', action: onSettings },
    { name: 'City themes', description: 'Customize', action: onThemes },
    {
      name: 'Refresh GitHub',
      description: 'Synchronize contributions',
      action: () => (connected ? void refresh() : onConnect()),
    },
    { name: 'Fullscreen city', description: 'Camera', action: onFullscreen },
    ...Object.keys(THEMES).map((t) => ({
      name: t,
      description: 'City theme',
      action: () => update({ theme: t as ThemeName, color: '', background: '' }),
    })),
    ...Array.from({ length: 6 }, (_, i) => CURRENT_YEAR - i).map((y) => ({
      name: String(y),
      description: 'Switch contribution year',
      action: () => void setYear(y),
    })),
    ...data.repos.map((r) => ({
      name: r.nameWithOwner,
      description: 'Repository',
      action: () => window.open(r.url, '_blank', 'noopener,noreferrer'),
    })),
  ]
  const fuzzy = (s: string, q: string) => {
    let i = 0
    for (const c of s.toLowerCase()) if (c === q[i]) i++
    return i === q.length
  }
  const filtered = cmds
    .filter((c) => fuzzy(c.name + ' ' + c.description, query.trim().toLowerCase()))
    .slice(0, 12)
  if (query.trim())
    filtered.push({
      name: `Search web for "${query}"`,
      description: 'Web search',
      action: () =>
        window.open(searchUrl(settings.searchEngine, query), '_blank', 'noopener,noreferrer'),
    })
  const select = (cmd: Cmd) => {
    onClose()
    cmd.action()
  }
  return (
    <Modal title="Command palette" onClose={onClose}>
      <div className="palette-input">
        <Search size={21} />
        <input
          autoFocus
          placeholder="Type a command or search…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setIndex(0)
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setIndex((i) => Math.min(filtered.length - 1, i + 1))
            }
            if (e.key === 'ArrowUp') {
              e.preventDefault()
              setIndex((i) => Math.max(0, i - 1))
            }
            if (e.key === 'Enter' && filtered[index]) select(filtered[index])
          }}
        />
      </div>
      <div className="command-results">
        {filtered.map((c, i) => (
          <button
            key={c.name}
            className={i === index ? 'active' : ''}
            onMouseEnter={() => setIndex(i)}
            onClick={() => select(c)}
          >
            <span>
              <strong>{c.name}</strong>
              <small>{c.description}</small>
            </span>
            <ArrowRight size={16} />
          </button>
        ))}
      </div>
      <div className="palette-footer">
        <kbd>↑ ↓</kbd> Navigate <kbd>Enter</kbd> Select <kbd>Esc</kbd> Close
      </div>
    </Modal>
  )
}
export default App
