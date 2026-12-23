/**
 * What shows while another page is on its way: what the reader pressed stays down (`data-wait`) and
 * the sign under the header types (`components/PageWait.tsx`). It is plain DOM, so that an island page
 * has it without a library, and it loads at the first sign of the reader (`lib/page-wait-ahead.ts`).
 */
import { SLOW, say } from './wait-words'

const sign = () => document.querySelector<HTMLElement>('.wait')

let pressed: Element | null = null
let slow = 0

const pressable = (target: EventTarget | null) =>
  target instanceof Element ? target.closest('a[href], button, [role="option"]') : null

const press = (event: Event) => {
  pressed = pressable(event.target)
}

export function begin() {
  const element = sign()
  if (!element) return
  end()
  element.dataset.on = 'busy'
  document.getElementById('main')?.setAttribute('aria-busy', 'true')
  if (pressed?.isConnected) pressed.setAttribute('data-wait', '')
  slow = window.setTimeout(() => {
    element.dataset.on = 'slow'
    say('slow')
  }, SLOW)
}

export function end() {
  clearTimeout(slow)
  const element = sign()
  if (element?.dataset.on) {
    delete element.dataset.on
    say()
  }
  document.getElementById('main')?.removeAttribute('aria-busy')
  for (const waiting of document.querySelectorAll('a[data-wait], button[data-wait]'))
    waiting.removeAttribute('data-wait')
}

/** Says that there is no connection; `again` runs when the reader tries again with one. */
export function offline(again: () => void) {
  const element = sign()
  const button = element?.querySelector('button')
  if (!element || !button) return
  end()
  element.dataset.on = 'offline'
  say('offline')
  button.onclick = () => {
    if (navigator.onLine) {
      end()
      return again()
    }
    element.dataset.on = 'busy'
    window.setTimeout(() => {
      if (element.dataset.on !== 'busy') return
      element.dataset.on = 'offline'
      button.focus()
    }, 600)
  }
  window.addEventListener('online', end, { once: true })
}

/** A link that loads another page of the site as a document. */
function leaving(event: MouseEvent) {
  if (event.defaultPrevented || event.button !== 0) return
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const link = pressable(event.target)
  if (
    !(link instanceof HTMLAnchorElement) ||
    link.download ||
    (link.target && link.target !== '_self')
  )
    return
  const { origin, pathname, search } = new URL(link.href)
  if (origin !== location.origin || /\.\w+$/.test(pathname)) return
  if (pathname === location.pathname && search === location.search) return
  return link
}

function leave(event: MouseEvent) {
  const link = leaving(event)
  if (!link) return
  if (navigator.onLine) return begin()
  event.preventDefault()
  offline(() => location.assign(link.href))
}

/**
 * Remembers what the reader presses, `clicked` when they did before this loaded. With `documents` each
 * page is a document of its own, and the click starts the wait.
 */
export function watch(documents: boolean, clicked?: MouseEvent) {
  if (clicked) press(clicked)
  document.addEventListener('click', press, true)
  if (!documents) return
  if (clicked) leave(clicked)
  window.addEventListener('click', leave)
  window.addEventListener('pageshow', end)
  const { navigation } = window as { navigation?: EventTarget }
  navigation?.addEventListener('navigateerror', end)
}
