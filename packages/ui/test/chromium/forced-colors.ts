import { afterEach, beforeEach, expect } from 'vitest'
import { cdp } from 'vitest/browser'
import { cleanup } from '../react/render.tsx'

function media(active: boolean) {
  const session = cdp() as unknown as { send(method: string, params: object): Promise<void> }
  return session.send('Emulation.setEmulatedMedia', {
    features: active ? [{ name: 'forced-colors', value: 'active' }] : [],
  })
}

beforeEach(async () => {
  await media(true)
  expect(matchMedia('(forced-colors: active)').matches).toBe(true)
})

afterEach(async () => {
  await media(false)
  await cleanup()
})

export function expectVisibleFill(fill: Element, track: Element) {
  expect(fill.getBoundingClientRect().width).toBeGreaterThan(0)
  expect(getComputedStyle(fill).backgroundColor).not.toBe(getComputedStyle(track).backgroundColor)
}
