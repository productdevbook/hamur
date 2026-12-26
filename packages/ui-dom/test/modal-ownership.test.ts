// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { announce, registerLiveAnnouncer } from '../src/live-announcer'
import { addPreviouslyFocusedElement, getReturnFocusTarget } from '../src/popups/focusScope'
import { markOthers, markOthersInert } from '../src/popups/markOthers'
import { SCROLL_LOCKER } from '../src/popups/scrollLock'

afterEach(() => {
  document.body.replaceChildren()
  vi.useRealTimers()
})

it('keeps focus history when another document fills its own history', () => {
  const button = document.body.appendChild(document.createElement('button'))
  addPreviouslyFocusedElement(button)
  const frame = document.body.appendChild(document.createElement('iframe'))
  const doc = frame.contentDocument!
  const other = doc.body.appendChild(doc.createElement('button'))
  for (let i = 0; i < 21; i++) addPreviouslyFocusedElement(other)
  expect(getReturnFocusTarget(null, null, false)).toBe(button)
  expect(getReturnFocusTarget(document.createElement('button'), null, false)).toBe(button)
})

it.each(['aria-hidden', 'inert'])('releases %s once per acquisition', (attribute) => {
  const popup = document.body.appendChild(document.createElement('div'))
  const sibling = document.body.appendChild(document.createElement('section'))
  sibling.setAttribute('data-base-ui-inert', 'original')
  const acquire = () => attribute === 'inert'
    ? markOthersInert([popup])
    : markOthers([popup], { ariaHidden: true })
  const first = acquire()
  const second = acquire()
  second()
  second()
  expect(sibling.hasAttribute(attribute)).toBe(true)
  first()
  expect(sibling.hasAttribute(attribute)).toBe(false)
  expect(sibling.getAttribute('data-base-ui-inert')).toBe('original')
})

it('keeps the active scroll lock when another owner releases twice', () => {
  vi.useFakeTimers()
  const first = SCROLL_LOCKER.acquire(document.body)
  const second = SCROLL_LOCKER.acquire(document.body)
  try {
    first()
    first()
    expect(SCROLL_LOCKER.lockCount).toBe(1)
  } finally {
    second()
    vi.runAllTimers()
  }
})

it('does not send an announcement into an unfocused frame', async () => {
  vi.useFakeTimers()
  const frame = document.body.appendChild(document.createElement('iframe'))
  const doc = frame.contentDocument!
  const polite = doc.body.appendChild(doc.createElement('div'))
  const release = registerLiveAnnouncer(doc.body, polite, doc.createElement('div'))
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  try {
    document.body.appendChild(document.createElement('button')).focus()
    announce('Saved')
    await vi.advanceTimersByTimeAsync(1000)
    expect(polite.textContent).toBe('')
  } finally {
    release()
    warn.mockRestore()
  }
})
