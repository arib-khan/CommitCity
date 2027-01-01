import type { Day, YearData, ThemeName, Cycle, Settings } from './types'
export const CURRENT_YEAR = new Date().getFullYear()
export const dateKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const isoDay = (date: string) => new Date(date + 'T12:00:00')
export function calendar(year: number, days: Day[], now = dateKey()): Day[] {
  const map = new Map(days.map((d) => [d.date, d.count]))
  const out: Day[] = []
  for (let t = new Date(year, 0, 1, 12); t.getFullYear() === year; t.setDate(t.getDate() + 1)) {
    const date = dateKey(t)
    if (date <= now) out.push({ date, count: Math.max(0, map.get(date) || 0) })
  }
  return out
}
export function stats(days: Day[], today = dateKey()) {
  const total = days.reduce((s, d) => s + d.count, 0),
    active = days.filter((d) => d.count > 0).length
  let run = 0,
    longest = 0
  const weekdays = Array.from({ length: 7 }, () => 0),
    months = Array.from({ length: 12 }, () => 0),
    weekly: number[] = []
  days.forEach((d, i) => {
    run = d.count > 0 ? run + 1 : 0
    longest = Math.max(longest, run)
    weekdays[isoDay(d.date).getDay()] += d.count
    months[Number(d.date.slice(5, 7)) - 1] += d.count
    const w = Math.floor((i + isoDay(days[0].date).getDay()) / 7)
    weekly[w] = (weekly[w] || 0) + d.count
  })
  let current = 0
  const last = days.at(-1)
  if (
    last?.date === today ||
    last?.date === dateKey(new Date(isoDay(today).getTime() - 86400000))
  ) {
    let j = days.length - 1
    if (last.date === today && last.count === 0) j--
    while (j >= 0 && days[j].count > 0) {
      current++
      j--
    }
  }
  const weekStart = new Date(isoDay(today))
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7))
  return {
    total,
    active,
    inactive: days.length - active,
    average: days.length ? total / days.length : 0,
    current,
    longest,
    weekdays,
    months,
    weekly,
    today: days.find((d) => d.date === today)?.count || 0,
    week: days
      .filter((d) => d.date >= dateKey(weekStart) && d.date <= today)
      .reduce((s, d) => s + d.count, 0),
    month: days
      .filter((d) => d.date.startsWith(today.slice(0, 7)))
      .reduce((s, d) => s + d.count, 0),
  }
}
export const formatNum = (n: number) => n.toLocaleString()
export const formatDate = (s: string) =>
  isoDay(s).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
export function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 4294967296
}
export function buildingHeight(count: number, scale = 1) {
  return count ? (0.45 + Math.log1p(count) * 0.94) * scale : 0
}
export function getCycle(cycle: Cycle, hour = new Date().getHours()) {
  return cycle !== 'auto'
    ? cycle
    : hour < 6 || hour >= 20
      ? 'night'
      : hour < 10
        ? 'morning'
        : hour < 17
          ? 'afternoon'
          : hour < 20
            ? 'sunset'
            : 'night'
}
export const THEMES: Record<
  ThemeName,
  {
    label: string
    description: string
    colors: string[]
    ground: string
    road: string
    sky: string
    tree: string
    window: string
  }
> = {
  Metropolitan: {
    label: 'Metropolitan',
    description: 'Glass towers and landscaped avenues',
    colors: ['#548273', '#78a293', '#a2c5b8', '#c2d3c8', '#42695e'],
    ground: '#30423d',
    road: '#1b302d',
    sky: '#182823',
    tree: '#4f8b6e',
    window: '#d9f4d3',
  },
  Cyberpunk: {
    label: 'Cyberpunk',
    description: 'Electric neon after dark',
    colors: ['#5d4594', '#d34ba1', '#22b8cc', '#473b79', '#a873d0'],
    ground: '#27233d',
    road: '#161a2e',
    sky: '#17152c',
    tree: '#7669ab',
    window: '#8ef5ff',
  },
  Minimal: {
    label: 'Minimal',
    description: 'A quiet monochrome model',
    colors: ['#b7c0c5', '#eff2ef', '#788a94', '#d7dfdf', '#a1acae'],
    ground: '#a6b2b6',
    road: '#6e8188',
    sky: '#c4ced1',
    tree: '#8c9a9a',
    window: '#fcffff',
  },
  Nature: {
    label: 'Nature',
    description: 'A garden city in bloom',
    colors: ['#62916a', '#a3bc80', '#d6d5a0', '#749d84', '#41684f'],
    ground: '#47623c',
    road: '#3b4832',
    sky: '#293e32',
    tree: '#83bc70',
    window: '#f2edc0',
  },
  'GitHub Green': {
    label: 'GitHub Green',
    description: 'Your contribution graph, elevated',
    colors: ['#216e39', '#30a14e', '#40c463', '#9be9a8', '#39d353'],
    ground: '#203b2c',
    road: '#14271e',
    sky: '#11271c',
    tree: '#37a45a',
    window: '#caffd0',
  },
  'Space Colony': {
    label: 'Space Colony',
    description: 'A settlement on another world',
    colors: ['#a6acbe', '#6e91c0', '#d4b6ae', '#66728d', '#c1d5e8'],
    ground: '#534c60',
    road: '#332f49',
    sky: '#19182f',
    tree: '#a884c6',
    window: '#b4e9ff',
  },
  'Cozy Town': {
    label: 'Cozy Town',
    description: 'Warm roofs and tranquil streets',
    colors: ['#d0a174', '#cf846d', '#e3c59d', '#8fadb1', '#aebc87'],
    ground: '#6f7652',
    road: '#484a3d',
    sky: '#4b493d',
    tree: '#89ad73',
    window: '#ffe8b5',
  },
}
export const defaults: Settings = {
  theme: 'Metropolitan',
  mode: 'dark',
  cycle: 'auto',
  graphics: 'auto',
  height: 1,
  lighting: 1,
  greenery: true,
  windows: true,
  autoRotate: false,
  reducedMotion: false,
  daily: 3,
  weekly: 15,
  monthly: 60,
  yearly: 500,
  left: true,
  right: true,
  reminder: false,
  streakReminder: false,
  goalNotice: false,
  weeklyNotice: false,
  inactiveNotice: false,
  reminderTime: '19:00',
  inactiveDays: 30,
  searchEngine: 'google',
  widgets: ['clock', 'search', 'links', 'notes', 'tasks', 'focus'],
  notes: '',
  tasks: [],
  links: [
    { title: 'GitHub', url: 'https://github.com' },
    { title: 'GitHub Issues', url: 'https://github.com/issues' },
    { title: 'GitHub PRs', url: 'https://github.com/pulls' },
  ],
  pinned: [],
  color: '',
  background: '',
  camera: 'isometric',
  widgetSize: 'comfortable',
  achievements: [],
  demoPinsSet: false,
  decorations: true,
}
export function achievements(data: YearData) {
  const s = stats(data.days)
  return [
    {
      name: 'First Contribution',
      description: 'Make your first contribution',
      earned: s.total >= 1,
    },
    {
      name: 'First Skyscraper',
      description: 'Reach 10 contributions in one day',
      earned: data.days.some((d) => d.count >= 10),
    },
    { name: '7-Day Streak', description: 'Contribute seven days in a row', earned: s.longest >= 7 },
    {
      name: '30-Day Streak',
      description: 'Contribute thirty days in a row',
      earned: s.longest >= 30,
    },
    { name: '100 Contributions', description: 'Reach 100 contributions', earned: s.total >= 100 },
    {
      name: '365 Active Days',
      description: 'Contribute on 365 unique days',
      earned: s.active >= 365,
    },
    {
      name: 'City Architect',
      description: 'Reach 1,000 contributions in one year',
      earned: s.total >= 1000,
    },
  ]
}
export function demoData(year: number): YearData {
  const days = calendar(year, []).map((d) => {
    const h = hash(d.date),
      n = hash(d.date + 'floor'),
      weekday = isoDay(d.date).getDay()
    return {
      ...d,
      count:
        h < 0.22 || (weekday === 0 && h < 0.54)
          ? 0
          : 1 + Math.floor(n * n * 15) + (n > 0.97 ? 13 : 0),
    }
  })
  const repos = [
    ['atlas-ui', 'TypeScript', '#3178c6', 124, 4],
    ['orbit-api', 'Python', '#3572a5', 82, 3],
    ['pixel-notes', 'JavaScript', '#f1e05a', 46, 2],
    ['devkit', 'Rust', '#dea584', 18, 1],
  ].map(([name, language, color, stars, issues], i) => ({
    id: 'demo-' + i,
    name: name as string,
    nameWithOwner: 'demo/' + name,
    url: 'https://github.com',
    language: language as string,
    color: color as string,
    stars: stars as number,
    forks: i + 1,
    issues: issues as number,
    private: false,
    updatedAt: new Date(Date.now() - i * 86400000 * 4).toISOString(),
    pushedAt: new Date(Date.now() - i * 86400000 * 4).toISOString(),
    archived: false,
  }))
  return {
    year,
    days,
    total: stats(days).total,
    fetchedAt: Date.now(),
    categories: {},
    restricted: 0,
    repos,
    activity: [
      {
        id: 'demo-act1',
        type: 'Commit',
        repo: 'atlas-ui',
        title: 'Refine city dashboard components',
        date: new Date(Date.now() - 3600000).toISOString(),
        url: '',
        private: false,
      },
      {
        id: 'demo-act2',
        type: 'Pull request',
        repo: 'orbit-api',
        title: 'Improve API response caching',
        date: new Date(Date.now() - 7200000).toISOString(),
        url: '',
        private: false,
      },
      {
        id: 'demo-act3',
        type: 'Issue',
        repo: 'pixel-notes',
        title: 'Add keyboard shortcuts',
        date: new Date(Date.now() - 86400000).toISOString(),
        url: '',
        private: false,
      },
      {
        id: 'demo-act4',
        type: 'Commit',
        repo: 'devkit',
        title: 'Update project documentation',
        date: new Date(Date.now() - 172800000).toISOString(),
        url: '',
        private: false,
      },
    ],
    profile: {
      login: 'developer',
      name: 'Developer',
      avatarUrl: '',
      createdAt: '2020-01-01',
      url: 'https://github.com',
    },
    years: [year, year - 1, year - 2],
    warnings: [],
    demo: true,
  }
}
export function safeUrl(url: string) {
  try {
    const u = new URL(url)
    return ['https:', 'http:'].includes(u.protocol) ? u.href : null
  } catch {
    return null
  }
}
export const ago = (value: string) => {
  const d = Math.max(0, Date.now() - Date.parse(value)),
    mins = Math.floor(d / 60000)
  return mins < 1
    ? 'Just now'
    : mins < 60
      ? `${mins}m ago`
      : mins < 1440
        ? `${Math.floor(mins / 60)}h ago`
        : `${Math.floor(mins / 1440)}d ago`
}
