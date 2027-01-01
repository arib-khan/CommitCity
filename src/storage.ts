export const extension = typeof chrome !== 'undefined' && !!chrome.storage?.local
export async function read<T>(key: string, fallback: T): Promise<T> {
  if (extension) {
    const result = await chrome.storage.local.get(key)
    return (result[key] as T) ?? fallback
  }
  try {
    return (
      JSON.parse(
        (key === 'token' ? sessionStorage : localStorage).getItem('commitcity:' + key) || 'null',
      ) ?? fallback
    )
  } catch {
    return fallback
  }
}
export async function write<T>(key: string, value: T) {
  if (extension) await chrome.storage.local.set({ [key]: value })
  else
    (key === 'token' ? sessionStorage : localStorage).setItem(
      'commitcity:' + key,
      JSON.stringify(value),
    )
}
export async function remove(...keys: string[]) {
  if (extension) await chrome.storage.local.remove(keys)
  else
    keys.forEach((k) => {
      localStorage.removeItem('commitcity:' + k)
      sessionStorage.removeItem('commitcity:' + k)
    })
}
export async function clearAll() {
  if (extension) await chrome.storage.local.clear()
  else {
    Object.keys(localStorage)
      .filter((k) => k.startsWith('commitcity:'))
      .forEach((k) => localStorage.removeItem(k))
    sessionStorage.removeItem('commitcity:token')
  }
}
