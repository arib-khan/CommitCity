import { useState } from 'react'
import {
  Palette,
  Sun,
  Bell,
  User,
  ShieldCheck,
  Download,
  RotateCcw,
  Keyboard,
  Target,
  LayoutDashboard,
  Monitor,
  Check,
  LogOut,
  Github,
} from 'lucide-react'
import { useStore } from './store'
import { defaults, THEMES } from './model'
import type { Settings, ThemeName } from './types'
import { Modal, Toggle, Select, download, External } from './ui'
import { extension } from './storage'
import { exportSummary } from './export'
export function ThemePicker({
  value,
  onChange,
}: {
  value: ThemeName
  onChange: (theme: ThemeName) => void
}) {
  return (
    <div className="theme-grid">
      {Object.entries(THEMES).map(([name, t]) => (
        <button
          key={name}
          className={'theme-card ' + (name === value ? 'chosen' : '')}
          onClick={() => onChange(name as ThemeName)}
        >
          <div className="theme-preview" style={{ background: t.sky }}>
            <div className="theme-platform" style={{ background: t.ground }} />
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <i
                key={i}
                style={{
                  height: 22 + [7, 39, 19, 55, 32, 13, 26][i],
                  background: t.colors[i % t.colors.length],
                  left: 12 + i * 12 + '%',
                  bottom: 11 + (i % 2) * 8,
                }}
              />
            ))}
            {name === value && (
              <span>
                <Check size={13} />
              </span>
            )}
          </div>
          <strong>{name}</strong>
          <small>{t.description}</small>
        </button>
      ))}
    </div>
  )
}
export function ConnectModal({
  onClose,
  finishOnConnect = true,
}: {
  onClose: () => void
  finishOnConnect?: boolean
}) {
  const { connect, loading, error, connected, finish } = useStore(),
    [token, setToken] = useState(''),
    [show, setShow] = useState(false)
  return (
    <Modal
      title={connected ? 'Reconnect GitHub' : 'Connect your GitHub'}
      subtitle="Bring your real contribution history into your city."
      onClose={onClose}
    >
      <div className="connect-intro">
        <div className="connect-icon">
          <Github size={32} />
        </div>
        <div>
          <strong>Secure, local connection</strong>
          <p>
            Use a personal access token. CommitCity sends it only to GitHub and keeps it in local
            extension storage; no server or telemetry.
          </p>
        </div>
      </div>
      {!extension && (
        <p className="muted">
          Development preview: the token is stored only in this tab session. Install the extension
          for full Chrome features.
        </p>
      )}
      <ol className="steps">
        <li>
          Open{' '}
          <External url="https://github.com/settings/tokens/new">
            GitHub's classic token settings <span>↗</span>
          </External>
          .
        </li>
        <li>
          Set an expiration date and grant <code>read:user</code>. For authorized private repository
          details, GitHub classic tokens require broader <code>repo</code> access; only grant that
          if you need it. The extension performs read-only API calls.
        </li>
        <li>
          Generate and paste the token below. You can revoke it at any time in GitHub settings.
        </li>
      </ol>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          try {
            await connect(token)
            setToken('')
            if (finishOnConnect) finish()
            onClose()
          } catch {
            /* shown in store */
          }
        }}
      >
        <label className="field-label">Personal access token</label>
        <div className="token-field">
          <input
            autoComplete="off"
            spellCheck={false}
            type={show ? 'text' : 'password'}
            placeholder="ghp_…"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            required
          />
          <button type="button" className="plain-button" onClick={() => setShow(!show)}>
            {show ? 'Hide' : 'Show'}
          </button>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="button primary full" disabled={loading || !token.trim()}>
          {loading ? 'Importing contributions…' : 'Connect and build my city'}
        </button>
      </form>
      <button
        className="button ghost full"
        onClick={() => {
          if (finishOnConnect) finish()
          onClose()
        }}
      >
        Continue exploring demo
      </button>
    </Modal>
  )
}
export function SettingsModal({
  onClose,
  onConnect,
  initial = 'Appearance',
  onExport,
}: {
  onClose: () => void
  onConnect: () => void
  initial?: string
  onExport: (type: 'export' | 'transparent' | 'poster') => void
}) {
  const { settings: s, update, connected, data, disconnect, reset } = useStore(),
    [section, setSection] = useState(initial),
    [message, setMessage] = useState('')
  const sections = [
    ['Appearance', Palette],
    ['City', Sun],
    ['Account', User],
    ['Layout', LayoutDashboard],
    ['Notifications', Bell],
    ['Goals', Target],
    ['Shortcuts', Keyboard],
    ['Performance', Monitor],
    ['Privacy', ShieldCheck],
    ['Export', Download],
    ['Reset', RotateCcw],
  ] as const
  const number = (
    key: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'inactiveDays',
    label: string,
  ) => (
    <label className="setting-line">
      <span>{label}</span>
      <input
        type="number"
        min={1}
        max={100000}
        value={s[key]}
        onChange={(e) => update({ [key]: Math.max(1, Math.min(100000, +e.target.value || 1)) })}
      />
    </label>
  )
  const notification = async (
    key: 'reminder' | 'streakReminder' | 'goalNotice' | 'weeklyNotice' | 'inactiveNotice',
    checked: boolean,
  ) => {
    if (checked) {
      if (!extension) {
        setMessage('Notifications require installation as a Chrome extension.')
        return
      }
      if (!(await chrome.permissions.request({ permissions: ['notifications'] }))) {
        setMessage('Notification permission was not granted.')
        return
      }
    }
    update({ [key]: checked })
    setMessage('')
  }
  const set = (key: keyof Settings, value: unknown) => update({ [key]: value })
  return (
    <Modal title="Settings" subtitle="Make CommitCity yours." onClose={onClose} wide>
      <div className="settings-shell">
        <nav className="settings-nav">
          {sections.map(([name, Icon]) => (
            <button
              key={name}
              className={section === name ? 'selected' : ''}
              onClick={() => {
                setSection(name)
                setMessage('')
              }}
            >
              <Icon size={16} />
              {name}
            </button>
          ))}
        </nav>
        <div className="settings-body">
          <h3>{section}</h3>
          {section === 'Appearance' && (
            <>
              <label className="setting-line">
                Interface theme{' '}
                <Select
                  value={s.mode}
                  label="Interface theme"
                  onChange={(v) => set('mode', v)}
                  options={['dark', 'light', 'system'].map((v) => ({
                    value: v,
                    label: v[0].toUpperCase() + v.slice(1),
                  }))}
                />
              </label>
              <h4>City theme</h4>
              <ThemePicker
                value={s.theme}
                onChange={(theme) => update({ theme, color: '', background: '' })}
              />
            </>
          )}
          {section === 'City' && (
            <>
              <label className="setting-line">
                Day & night{' '}
                <Select
                  value={s.cycle}
                  label="Day and night"
                  onChange={(v) => set('cycle', v)}
                  options={['auto', 'morning', 'afternoon', 'sunset', 'night'].map((v) => ({
                    value: v,
                    label: v,
                  }))}
                />
              </label>
              <label className="setting-line">
                Camera angle{' '}
                <Select
                  value={s.camera}
                  label="Camera angle"
                  onChange={(v) => set('camera', v)}
                  options={['isometric', 'perspective', 'top'].map((v) => ({ value: v, label: v }))}
                />
              </label>
              {(['height', 'lighting'] as const).map((k) => (
                <label className="setting-line" key={k}>
                  {k === 'height' ? 'Building height' : 'Lighting intensity'}{' '}
                  <span>
                    {s[k].toFixed(1)}×{' '}
                    <input
                      type="range"
                      min=".5"
                      max="2"
                      step=".1"
                      value={s[k]}
                      onChange={(e) => update({ [k]: +e.target.value })}
                    />
                  </span>
                </label>
              ))}
              {(['color', 'background'] as const).map((k) => (
                <label className="setting-line" key={k}>
                  {k === 'color' ? 'Building color override' : 'Scene background override'}{' '}
                  <span>
                    <input
                      type="color"
                      value={s[k] || '#779c8c'}
                      onChange={(e) => update({ [k]: e.target.value })}
                    />
                    <button className="plain-button" onClick={() => update({ [k]: '' })}>
                      Default
                    </button>
                  </span>
                </label>
              ))}
              <Toggle
                label="Parks and trees"
                checked={s.greenery}
                onChange={(greenery) => update({ greenery })}
              />
              <Toggle
                label="Milestone decorations"
                description="Adds rooftop beacons after the 100-contribution milestone."
                checked={s.decorations}
                onChange={(decorations) => update({ decorations })}
              />
              <Toggle
                label="Building windows"
                checked={s.windows}
                onChange={(windows) => update({ windows })}
              />
              <Toggle
                label="Auto-rotate camera"
                checked={s.autoRotate}
                onChange={(autoRotate) => update({ autoRotate })}
              />
            </>
          )}
          {section === 'Account' && (
            <>
              <p className="muted">
                {connected
                  ? 'Connected as @' + data.profile.login
                  : 'You are exploring sample data in demo mode.'}
              </p>
              <button className="button primary" onClick={onConnect}>
                <Github size={16} />
                {connected ? 'Reconnect' : 'Connect GitHub'}
              </button>
              {connected && (
                <button
                  className="button danger"
                  onClick={() => {
                    if (confirm('Disconnect and remove your local GitHub cache?')) void disconnect()
                  }}
                >
                  <LogOut size={16} /> Disconnect
                </button>
              )}
              <p className="muted">
                Your token is stored locally, not synced. Revoke access directly in{' '}
                <External url="https://github.com/settings/tokens">GitHub settings</External>.
              </p>
            </>
          )}
          {section === 'Layout' && (
            <>
              <Toggle
                label="Sidebar city statistics"
                description="Personal stats and pinned repositories"
                checked={s.left}
                onChange={(left) => update({ left })}
              />
              <Toggle
                label="Right sidebar"
                description="Recent GitHub activity"
                checked={s.right}
                onChange={(right) => update({ right })}
              />
              <label className="setting-line">
                Web search provider{' '}
                <Select
                  label="Search provider"
                  value={s.searchEngine}
                  onChange={(v) => set('searchEngine', v)}
                  options={[
                    { value: 'google', label: 'Google' },
                    { value: 'duckduckgo', label: 'DuckDuckGo' },
                    { value: 'bing', label: 'Bing' },
                  ]}
                />
              </label>
            </>
          )}
          {section === 'Notifications' && (
            <>
              <p className="muted">
                Reminders run locally through Chrome alarms and require optional notification
                permission.
              </p>
              <Toggle
                label="Daily contribution reminder"
                checked={s.reminder}
                onChange={(v) => void notification('reminder', v)}
              />
              <Toggle
                label="Streak reminder"
                checked={s.streakReminder}
                onChange={(v) => void notification('streakReminder', v)}
              />
              <Toggle
                label="Daily goal complete"
                checked={s.goalNotice}
                onChange={(v) => void notification('goalNotice', v)}
              />
              <Toggle
                label="Weekly progress summary"
                checked={s.weeklyNotice}
                onChange={(v) => void notification('weeklyNotice', v)}
              />
              <Toggle
                label="Inactive repository reminder"
                checked={s.inactiveNotice}
                onChange={(v) => void notification('inactiveNotice', v)}
              />
              <label className="setting-line">
                Reminder time (local){' '}
                <input
                  type="time"
                  value={s.reminderTime}
                  onChange={(e) => update({ reminderTime: e.target.value || '19:00' })}
                />
              </label>
              {number('inactiveDays', 'Inactive repository threshold (days)')}
              {message && <p role="status">{message}</p>}
            </>
          )}
          {section === 'Goals' && (
            <>
              {number('daily', 'Daily contributions')}
              {number('weekly', 'Weekly contributions')}
              {number('monthly', 'Monthly contributions')}
              {number('yearly', 'Yearly contributions')}
            </>
          )}
          {section === 'Shortcuts' && (
            <>
              <div className="data-row">
                <span>Command palette</span>
                <kbd>Ctrl / ⌘ + K</kbd>
              </div>
              <div className="data-row">
                <span>Close dialog</span>
                <kbd>Esc</kbd>
              </div>
              <div className="data-row">
                <span>City orbit</span>
                <kbd>Drag</kbd>
              </div>
              <div className="data-row">
                <span>Zoom</span>
                <kbd>Scroll</kbd>
              </div>
              <div className="data-row">
                <span>Pan</span>
                <kbd>Right drag</kbd>
              </div>
            </>
          )}
          {section === 'Performance' && (
            <>
              <label className="setting-line">
                Graphics quality{' '}
                <Select
                  label="Graphics quality"
                  value={s.graphics}
                  onChange={(v) => set('graphics', v)}
                  options={['auto', 'high', 'medium', 'low', '2d'].map((v) => ({
                    value: v,
                    label: v === '2d' ? '2D heatmap' : v,
                  }))}
                />
              </label>
              <Toggle
                label="Reduce motion"
                checked={s.reducedMotion}
                onChange={(reducedMotion) => update({ reducedMotion })}
              />
              <p className="muted">
                Low graphics disables shadows and individual building windows. Rendering pauses in
                hidden tabs. Choose 2D for devices without WebGL.
              </p>
            </>
          )}
          {section === 'Privacy' && (
            <>
              <p>
                CommitCity has no backend or hidden telemetry. Your data and preferences stay on
                this device. GitHub requests are authenticated directly to GitHub.
              </p>
              <p>
                Image exports and analytics exports contain contribution totals, not repository
                names or event details. Private GitHub activity may still affect the totals.
              </p>
              <button
                className="button danger"
                onClick={() => {
                  if (confirm('Delete all CommitCity data, settings, and tokens on this device?')) {
                    void reset()
                    onClose()
                  }
                }}
              >
                Delete all local data
              </button>
            </>
          )}
          {section === 'Export' && (
            <>
              <p className="muted">Exports omit repository names, event details, and tokens.</p>
              <div className="export-actions">
                <button
                  className="button secondary"
                  onClick={() => {
                    onClose()
                    onExport('export')
                  }}
                >
                  Export city PNG
                </button>
                <button
                  className="button secondary"
                  onClick={() => {
                    onClose()
                    onExport('transparent')
                  }}
                >
                  Transparent PNG
                </button>
                <button
                  className="button secondary"
                  onClick={() => {
                    onClose()
                    onExport('poster')
                  }}
                >
                  Yearly city poster
                </button>
                <button className="button secondary" onClick={() => exportSummary(data)}>
                  Summary card
                </button>
                <button
                  className="button secondary"
                  onClick={() =>
                    download(
                      `commitcity-${data.year}.json`,
                      JSON.stringify(
                        { year: data.year, demo: !!data.demo, days: data.days, total: data.total },
                        null,
                        2,
                      ),
                      'application/json',
                    )
                  }
                >
                  Analytics JSON
                </button>
                <button
                  className="button secondary"
                  onClick={() =>
                    download(
                      `commitcity-${data.year}.csv`,
                      'date,contributions\n' +
                        data.days.map((d) => `${d.date},${d.count}`).join('\n'),
                      'text/csv',
                    )
                  }
                >
                  Analytics CSV
                </button>
              </div>
            </>
          )}
          {section === 'Reset' && (
            <>
              <p>
                Reset visual and goal preferences without deleting the connected account or
                contribution cache.
              </p>
              <button
                className="button danger"
                onClick={() => {
                  if (confirm('Reset preferences?'))
                    update({
                      ...defaults,
                      pinned: s.pinned,
                      notes: s.notes,
                      tasks: s.tasks,
                      links: s.links,
                      achievements: s.achievements,
                    })
                }}
              >
                Reset preferences
              </button>
            </>
          )}
        </div>
      </div>
    </Modal>
  )
}
