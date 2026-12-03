import { useSyncExternalStore } from 'react'

const subscribe = (notify: () => void) => {
  window.addEventListener('hashchange', notify)
  return () => window.removeEventListener('hashchange', notify)
}

/** "#/result/abc" becomes ['result', 'abc']. */
export function useRoute(): string[] {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash)
  return hash.replace(/^#\/?/, '').split('/')
}

export const go = (path: string) => {
  window.location.hash = `/${path}`
}

/** Like go, but the current screen is not kept in the back history. */
export const replace = (path: string) => window.location.replace(`#/${path}`)
