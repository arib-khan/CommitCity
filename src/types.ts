export interface Day {
  date: string
  count: number
}
export interface Profile {
  login: string
  name: string | null
  avatarUrl: string
  createdAt: string
  url: string
}
export interface Repo {
  id: string
  name: string
  nameWithOwner: string
  url: string
  language: string | null
  color: string | null
  stars: number
  forks: number
  issues: number
  private: boolean
  updatedAt: string
  pushedAt: string | null
  archived: boolean
}
export interface Activity {
  id: string
  type: string
  repo: string
  title: string
  date: string
  url: string
  private: boolean
}
export interface YearData {
  year: number
  days: Day[]
  total: number
  fetchedAt: number
  categories: Record<string, number>
  restricted: number
  repos: Repo[]
  activity: Activity[]
  profile: Profile
  years: number[]
  warnings: string[]
  demo?: boolean
}
export type ThemeName =
  | 'Metropolitan'
  | 'Cyberpunk'
  | 'Minimal'
  | 'Nature'
  | 'GitHub Green'
  | 'Space Colony'
  | 'Cozy Town'
export type View = 'city' | 'analytics' | 'repositories' | 'goals' | 'utilities'
export type Cycle = 'auto' | 'morning' | 'afternoon' | 'sunset' | 'night'
export type Graphics = 'auto' | 'high' | 'medium' | 'low' | '2d'
export interface Settings {
  theme: ThemeName
  mode: 'dark' | 'light' | 'system'
  cycle: Cycle
  graphics: Graphics
  height: number
  lighting: number
  greenery: boolean
  windows: boolean
  autoRotate: boolean
  reducedMotion: boolean
  daily: number
  weekly: number
  monthly: number
  yearly: number
  left: boolean
  right: boolean
  reminder: boolean
  streakReminder: boolean
  goalNotice: boolean
  weeklyNotice: boolean
  inactiveNotice: boolean
  reminderTime: string
  inactiveDays: number
  searchEngine: 'google' | 'duckduckgo' | 'bing'
  widgets: string[]
  notes: string
  tasks: { id: string; text: string; done: boolean }[]
  links: { title: string; url: string }[]
  pinned: string[]
  color: string
  background: string
  camera: 'isometric' | 'perspective' | 'top'
  widgetSize: 'compact' | 'comfortable'
  achievements: string[]
  demoPinsSet: boolean
  decorations: boolean
}
