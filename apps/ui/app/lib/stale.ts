/**
 * A tab opened before a deploy asks for the old build's hashed chunks, which the new deploy no
 * longer serves. When a dynamic import fails that way, load the page again (once a minute at most,
 * so a real outage does not loop).
 */
const KEY = 'docs:stale-reload'
const STALE =
  /dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i

export function reloadIfStale(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)
  if (!STALE.test(message)) return false
  try {
    const last = Number(sessionStorage.getItem(KEY) ?? 0)
    if (Date.now() - last < 60_000) return false
    sessionStorage.setItem(KEY, String(Date.now()))
  } catch {
    // Storage blocked: reload anyway; the browser's own cache keeps this from looping fast.
  }
  location.reload()
  return true
}

/** Vite's own signal for a failed preload, and imports nobody caught. */
export function watchStaleChunks() {
  const onPreload = (e: Event) => {
    const error = (e as Event & { payload?: unknown }).payload
    if (reloadIfStale(error ?? 'Unable to preload CSS')) e.preventDefault()
  }
  const onRejection = (e: PromiseRejectionEvent) => void reloadIfStale(e.reason)
  window.addEventListener('vite:preloadError', onPreload)
  window.addEventListener('unhandledrejection', onRejection)
  return () => {
    window.removeEventListener('vite:preloadError', onPreload)
    window.removeEventListener('unhandledrejection', onRejection)
  }
}
