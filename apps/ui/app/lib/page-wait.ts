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

const waiting = () => /busy|slow/.test(sign()?.dataset.on ?? '')

/** A page is on its way; the wait goes on when it had begun. */
export function begin() {
  const element = sign()
  if (!element || waiting()) return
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

/** The link of a click that goes to another page of the site. */
function leaving(event: MouseEvent) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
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

/**
 * Starts the wait at each click that leaves the page. The body hears a click once the page is done with
 * it: a handler that keeps the reader here stops it. `router`: the app's router takes the page's links,
 * and prevents what the browser would do. `clicked` is a click made before this loaded.
 */
export function watch(router: boolean, clicked?: MouseEvent) {
  let refused: MouseEvent | undefined
  const onPress = (event: MouseEvent) => {
    press(event)
    if (navigator.onLine || event.defaultPrevented || !leaving(event)) return
    refused = event
    event.preventDefault()
  }
  const onLeave = (event: MouseEvent) => {
    const link = leaving(event)
    if (!link) return
    if (event === refused) return offline(() => link.click())
    if (event.defaultPrevented && !router) return
    end()
    begin()
  }
  window.addEventListener('click', onPress, true)
  document.body.addEventListener('click', onLeave)
  window.addEventListener('pageshow', end)
  const { navigation } = window as { navigation?: EventTarget }
  navigation?.addEventListener('navigateerror', end)
  if (!clicked) return
  press(clicked)
  if (!router && leaving(clicked)) begin()
}
