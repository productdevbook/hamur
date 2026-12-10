import { act } from '@mui/internal-test-utils'

/** Sets `document.visibilityState` and fires `visibilitychange`; `null` restores the real one. */
export async function setPageHidden(hidden: boolean | null) {
  if (hidden === null) {
    Reflect.deleteProperty(document, 'visibilityState')
    Reflect.deleteProperty(document, 'hidden')
    return
  }
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => (hidden ? 'hidden' : 'visible'),
  })
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'))
  })
}

/** Fires the window's `pageshow`, as a page restored from the back/forward cache does. */
export async function firePageShow(persisted = true) {
  const event =
    typeof PageTransitionEvent === 'function'
      ? new PageTransitionEvent('pageshow', { persisted })
      : Object.assign(new Event('pageshow'), { persisted })
  await act(async () => {
    window.dispatchEvent(event)
  })
}
