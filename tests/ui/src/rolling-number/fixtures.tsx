import * as React from 'react'
import * as RollingNumberModule from '@base-ui/react/rolling-number'
import { onTestFinished } from 'vitest'
import { screen } from '@mui/internal-test-utils'
import { settle, tick } from '../neutral/timing'

/**
 * Shared by the Rolling Number suite. The module is read through its namespace: an adapter without
 * the port gets the unported stub, which has no `RollingNumber`, and the suite skips (`ported`)
 * instead of failing to link.
 */
const namespace = RollingNumberModule as Record<string, any>

export const RollingNumber = namespace.RollingNumber
export const ported = RollingNumber != null

export const byTestId = (id: string) => screen.getByTestId(id)
export const root = () => byTestId('root')

const slot = (name: string) =>
  root().querySelector<HTMLElement>(`[data-slot="rolling-number-${name}"]`)
const slots = (element: Element, name: string) =>
  Array.from(element.querySelectorAll<HTMLElement>(`[data-slot="rolling-number-${name}"]`))

export const value = () => slot('value')!
export const display = () => slot('display')!
export const run = () => slot('number')
export const status = () => slot('status')
export const digits = () => slots(root(), 'digit')
export const glyphs = (element: Element = root()) => slots(element, 'glyph')
export const texts = () => slots(root(), 'text')
/** Not rendered, or, for a custom element the page authors, hidden. */
export const gone = (element: HTMLElement | null) =>
  element === null || (element.localName.includes('-') && element.hasAttribute('hidden'))

export const format = (
  number: number,
  locale: string = 'en-US',
  options?: Intl.NumberFormatOptions,
) => new Intl.NumberFormat(locale, options).format(number)

export const shown = (element: Element = root()) =>
  glyphs(element).map((glyph) => glyph.textContent)

/** Each glyph as its text, with `+` while it enters and `-` while it leaves. */
export const marked = (element: Element) =>
  glyphs(element).map((glyph) => {
    if (glyph.hasAttribute('data-ending-style')) return `-${glyph.textContent}`
    return glyph.hasAttribute('data-starting-style') ? `+${glyph.textContent}` : glyph.textContent
  })

/** Every value an element's text had after a change. */
export function record(element: Element) {
  const seen: string[] = []
  const observer = new MutationObserver(() => seen.push(element.textContent!))
  observer.observe(element, { childList: true, characterData: true, subtree: true })
  onTestFinished(() => observer.disconnect())
  return seen
}

/** Lets the runtime run its animations: the neutral adapters switch them off by default. */
export function enableAnimations() {
  const globals = globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }
  const previous = globals.BASE_UI_ANIMATIONS_DISABLED
  globals.BASE_UI_ANIMATIONS_DISABLED = false
  onTestFinished(() => {
    globals.BASE_UI_ANIMATIONS_DISABLED = previous
  })
}

/** An animation on `element` that runs until the test ends it. */
export function hold(element: Element) {
  let running = true
  let resolve = () => {}
  const finished = new Promise<void>((done) => {
    resolve = done
  })
  ;(element as any).getAnimations = () => (running ? [{ finished, playState: 'running' }] : [])
  return async () => {
    running = false
    resolve()
    await settle()
    await tick(100)
  }
}

export function Scene({
  value: number = 0,
  wrapperStyle,
  ...props
}: Record<string, any> & { value?: number; wrapperStyle?: React.CSSProperties }) {
  return (
    <div style={wrapperStyle}>
      <RollingNumber data-testid="root" locale="en-US" {...props} value={number} />
    </div>
  )
}
