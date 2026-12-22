import { flushSync, mount, unmount } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'
import { createColorMode } from '../src/color-mode'
import type { ColorMode } from '../src/color-mode'
import ColorModeFixture from './fixtures/ColorModeFixture.svelte'

const cleanups: (() => void)[] = []
afterEach(() => {
  cleanups
    .splice(0)
    .reverse()
    .forEach((cleanup) => cleanup())
  localStorage.clear()
  document.documentElement.removeAttribute('data-color-mode')
  document.documentElement.removeAttribute('data-color-mode-preference')
  document.documentElement.removeAttribute('class')
  document.documentElement.removeAttribute('style')
})

function createStore() {
  localStorage.setItem('color-mode', 'light')
  const colorMode = createColorMode()
  let listeners = 0
  const tracked: ColorMode = {
    ...colorMode,
    subscribe(listener) {
      listeners += 1
      const unsubscribe = colorMode.subscribe(listener)
      return () => {
        listeners -= 1
        unsubscribe()
      }
    },
  }
  cleanups.push(() => colorMode.destroy())
  return { colorMode: tracked, listeners: () => listeners }
}

describe('useColorMode (svelte)', () => {
  it('follows the store from mount until unmount', () => {
    const { colorMode, listeners } = createStore()
    const container = document.createElement('div')
    document.body.append(container)
    cleanups.push(() => container.remove())
    const app = mount(ColorModeFixture, { target: container, props: { colorMode } })
    flushSync()
    expect(container.textContent?.trim()).toBe('light light')

    flushSync(() => container.querySelector('button')!.click())
    expect(container.textContent?.trim()).toBe('system light')
    expect(listeners()).toBe(1)

    unmount(app)
    flushSync()
    expect(listeners()).toBe(0)
  })
})
