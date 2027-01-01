import { create } from 'zustand'
import { defaults, CURRENT_YEAR, demoData } from './model'
import { read, write, remove, clearAll, extension } from './storage'
import { getYear } from './github'
import type { Settings, YearData, View } from './types'
type State = {
  settings: Settings
  year: number
  data: YearData
  connected: boolean
  ready: boolean
  loading: boolean
  error: string
  view: View
  onboarded: boolean
  cache: Record<number, YearData>
  init: () => Promise<void>
  update: (patch: Partial<Settings>) => void
  setYear: (year: number) => Promise<void>
  refresh: () => Promise<void>
  connect: (token: string) => Promise<void>
  disconnect: () => Promise<void>
  reset: () => Promise<void>
  setView: (view: View) => void
  finish: () => void
}
const demoYear = CURRENT_YEAR - 1
let generation = 0
export const useStore = create<State>((set, get) => ({
  settings: defaults,
  year: demoYear,
  data: demoData(demoYear),
  connected: false,
  ready: false,
  loading: false,
  error: '',
  view: 'city',
  onboarded: false,
  cache: {},
  init: async () => {
    const [saved, token, cache, year, onboarded] = await Promise.all([
      read('settings', defaults),
      read('token', ''),
      read<Record<number, YearData>>('cache', {}),
      read('year', demoYear),
      read('onboarded', false),
    ])
    set({
      settings: { ...defaults, ...saved },
      connected: !!token,
      year,
      cache,
      onboarded,
      ready: true,
      data: token ? cache[year] || empty(year) : demoData(year),
    })
    if (token && (!cache[year] || Date.now() - cache[year].fetchedAt > 15 * 60000))
      void get().refresh()
  },
  update: (patch) => {
    const next = { ...get().settings, ...patch }
    set({ settings: next })
    void write('settings', next)
  },
  setYear: async (year) => {
    generation++
    set({
      year,
      data: get().connected ? get().cache[year] || empty(year) : demoData(year),
      error: '',
      loading: false,
    })
    void write('year', year)
    if (
      get().connected &&
      (!get().cache[year] || Date.now() - get().cache[year].fetchedAt > 15 * 60000)
    )
      await get().refresh()
  },
  refresh: async () => {
    if (get().loading || !get().connected) return
    const id = ++generation,
      year = get().year
    set({ loading: true, error: '' })
    try {
      const token = await read('token', '')
      if (!token) throw new Error('Connect GitHub first.')
      const data = await getYear(token, year)
      if (id !== generation) return
      const cache = { ...get().cache, [year]: data }
      set({ data, cache })
      await write('cache', cache)
    } catch (e) {
      if (id === generation)
        set({
          error:
            e instanceof Error
              ? e.message
              : 'Could not refresh GitHub. Cached data is shown if available.',
        })
    } finally {
      if (id === generation) set({ loading: false })
    }
  },
  connect: async (token) => {
    const id = ++generation
    set({ loading: true, error: '' })
    try {
      const cleaned = token.trim()
      if (!cleaned) throw new Error('Enter a GitHub personal access token.')
      const data = await getYear(cleaned, CURRENT_YEAR)
      if (id !== generation) return
      await write('token', cleaned)
      await write('cache', { [CURRENT_YEAR]: data })
      await write('year', CURRENT_YEAR)
      set({
        data,
        year: CURRENT_YEAR,
        cache: { [CURRENT_YEAR]: data },
        connected: true,
        settings: { ...get().settings, pinned: [], demoPinsSet: false },
      })
      await write('settings', get().settings)
    } catch (e) {
      if (id === generation) set({ error: e instanceof Error ? e.message : 'Unable to connect.' })
      throw e
    } finally {
      if (id === generation) set({ loading: false })
    }
  },
  disconnect: async () => {
    generation++
    await remove('token', 'cache', 'achievementHistory', 'noticeState')
    const settings = { ...get().settings, pinned: [], achievements: [], demoPinsSet: false }
    await write('settings', settings)
    await write('year', demoYear)
    set({
      settings,
      connected: false,
      cache: {},
      year: demoYear,
      data: demoData(demoYear),
      loading: false,
      error: '',
    })
  },
  reset: async () => {
    generation++
    await clearAll()
    set({
      settings: defaults,
      connected: false,
      cache: {},
      year: demoYear,
      data: demoData(demoYear),
      onboarded: false,
      view: 'city',
      loading: false,
      error: '',
    })
  },
  setView: (view) => set({ view }),
  finish: () => {
    set({ onboarded: true })
    void write('onboarded', true)
  },
}))
function empty(year: number): YearData {
  return {
    year,
    days: [],
    total: 0,
    fetchedAt: 0,
    categories: {},
    restricted: 0,
    repos: [],
    activity: [],
    profile: { login: '', name: null, avatarUrl: '', createdAt: '', url: '' },
    years: [year],
    warnings: [],
  }
}
if (extension)
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return
    const state = useStore.getState()
    if (changes.cache?.newValue && state.connected && !state.loading) {
      const cache = changes.cache.newValue as Record<number, YearData>
      useStore.setState({ cache, data: cache[state.year] || state.data })
    }
    if (changes.settings?.newValue)
      useStore.setState({ settings: { ...defaults, ...changes.settings.newValue } })
    if (changes.token && !changes.token.newValue && state.connected) void useStore.getState().init()
  })
