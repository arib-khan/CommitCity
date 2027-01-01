import { describe, it, expect, vi } from 'vitest'
import { defaults, dateKey, CURRENT_YEAR, demoData } from '../src/model'
import type { YearData } from '../src/types'
const { values } = vi.hoisted(() => ({ values: new Map<string, unknown>() }))
vi.mock('../src/storage', () => ({
  read: async (key: string, fallback: unknown) => values.get(key) ?? fallback,
  write: async (key: string, value: unknown) => {
    values.set(key, value)
  },
}))
vi.mock('../src/github', () => ({
  getYear: async () => {
    throw new Error('offline')
  },
}))
describe('background notification worker', () => {
  it('schedules alarms, gates notifications on permission, sends goal completion once per day', async () => {
    const installed: { fn?: () => void } = {},
      onAlarm: { fn?: (alarm: { name: string }) => void } = {},
      createAlarm = vi.fn(),
      notify = vi.fn().mockResolvedValue('test'),
      permission = vi.fn().mockResolvedValue(false)
    vi.stubGlobal('chrome', {
      storage: { local: { setAccessLevel: vi.fn() } },
      runtime: {
        onInstalled: {
          addListener: (fn: () => void) => {
            installed.fn = fn
          },
        },
        onStartup: { addListener: vi.fn() },
        getURL: vi.fn(),
      },
      alarms: {
        create: createAlarm,
        onAlarm: {
          addListener: (fn: (alarm: { name: string }) => void) => {
            onAlarm.fn = fn
          },
        },
      },
      action: { onClicked: { addListener: vi.fn() } },
      tabs: { create: vi.fn() },
      permissions: { contains: permission },
      notifications: { create: notify },
    })
    const data: YearData = {
      ...demoData(CURRENT_YEAR),
      demo: false,
      days: [{ date: dateKey(), count: 8 }],
      total: 8,
      fetchedAt: Date.now(),
    }
    values.set('settings', { ...defaults, goalNotice: true })
    values.set('token', 'test-token')
    values.set('cache', { [CURRENT_YEAR]: data })
    await import('../src/background')
    installed.fn?.()
    expect(createAlarm).toHaveBeenCalledWith('sync', { periodInMinutes: 30 })
    expect(createAlarm).toHaveBeenCalledWith('reminders', { periodInMinutes: 15 })
    onAlarm.fn?.({ name: 'reminders' })
    await new Promise((r) => setTimeout(r, 20))
    expect(notify).not.toHaveBeenCalled()
    permission.mockResolvedValue(true)
    onAlarm.fn?.({ name: 'reminders' })
    await vi.waitFor(() => expect(notify).toHaveBeenCalledTimes(1))
    expect(notify.mock.calls[0][0]).toBe('commitcity-goal')
    await vi.waitFor(() => expect(values.has('noticeState')).toBe(true))
    onAlarm.fn?.({ name: 'reminders' })
    await new Promise((r) => setTimeout(r, 20))
    expect(notify).toHaveBeenCalledTimes(1)
    vi.unstubAllGlobals()
  })
})
