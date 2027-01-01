import { read, write } from './storage'
import { getYear } from './github'
import { defaults, dateKey, stats, CURRENT_YEAR } from './model'
import type { YearData } from './types'
const sync = async () => {
  const token = await read('token', '')
  if (!token) return
  try {
    const data = await getYear(token, new Date().getFullYear())
    if ((await read('token', '')) !== token) return
    const cache = await read<Record<number, YearData>>('cache', {})
    await write('cache', { ...cache, [data.year]: data })
    return data
  } catch {
    return undefined
  }
}
async function notify(id: string, title: string, message: string) {
  if (await chrome.permissions.contains({ permissions: ['notifications'] }))
    await chrome.notifications.create(id, {
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title,
      message,
    })
}
async function reminders() {
  const settings = await read('settings', defaults)
  if (!(await chrome.permissions.contains({ permissions: ['notifications'] }))) return
  const token = await read('token', '')
  if (!token) return
  const cache = await read<Record<number, YearData>>('cache', {}),
    data = cache[CURRENT_YEAR]
  if (!data || Date.now() - data.fetchedAt > 24 * 3600000) return
  const today = dateKey(),
    s = stats(data.days),
    now = new Date()
  const sent = await read<Record<string, string>>('noticeState', {})
  const send = async (key: string, title: string, message: string) => {
    if (sent[key] !== today) {
      await notify('commitcity-' + key, title, message)
      sent[key] = today
    }
  }
  const time = now.toTimeString().slice(0, 5),
    due = time >= settings.reminderTime
  if (due && settings.reminder && s.today < settings.daily)
    await send(
      'daily',
      'Time to grow your city',
      `${s.today} of ${settings.daily} daily contributions so far. Make something meaningful!`,
    )
  if (due && settings.streakReminder && s.current > 0 && s.today === 0)
    await send(
      'streak',
      'Keep your streak alive',
      `Your ${s.current}-day contribution streak is waiting for you.`,
    )
  if (settings.goalNotice && s.today >= settings.daily)
    await send('goal', 'Daily goal complete', `Your city grew with ${s.today} contributions today.`)
  if (settings.weeklyNotice && now.getDay() === 0 && due)
    await send(
      'weekly',
      'Your weekly city report',
      `${s.week} contributions this week; ${s.current}-day streak.`,
    )
  if (settings.inactiveNotice && now.getDay() === 0 && due) {
    const count = data.repos.filter(
      (r) =>
        !r.archived &&
        Date.now() - Date.parse(r.pushedAt || r.updatedAt) > settings.inactiveDays * 86400000,
    ).length
    if (count)
      await send(
        'inactive',
        'Projects worth revisiting',
        `${count} visible repos have not been pushed recently.`,
      )
  }
  await write('noticeState', sent)
}
function start() {
  void chrome.alarms.create('sync', { periodInMinutes: 30 })
  void chrome.alarms.create('reminders', { periodInMinutes: 15 })
}
chrome.runtime.onInstalled.addListener(() => {
  void chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' })
  start()
})
chrome.runtime.onStartup.addListener(start)
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'sync') void sync()
  if (alarm.name === 'reminders') void reminders()
})
chrome.action.onClicked.addListener(
  () => void chrome.tabs.create({ url: chrome.runtime.getURL('index.html') }),
)
