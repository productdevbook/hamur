import { Component } from '@angular/core'
import { afterEach, describe, expect, it } from 'vitest'
import { createColorMode, useColorMode } from '../src/color-mode'
import type { ColorMode } from '../src/color-mode'
import { flush, render } from './helpers'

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

describe('useColorMode (angular)', () => {
  it('follows the store from the first render until destroy', async () => {
    const { colorMode, listeners } = createStore()
    @Component({
      template: `<span>{{ state.preference() }} {{ state.mode() }}</span>`,
    })
    class Host {
      readonly state = useColorMode(colorMode, { serverPreference: 'dark' })
    }
    const { unmount } = await render(Host)
    await flush()
    const text = () => document.querySelector('span')!.textContent
    expect(text()).toBe('light light')

    colorMode.setPreference('system')
    await flush()
    expect(text()).toBe('system light')
    expect(listeners()).toBe(1)

    unmount()
    expect(listeners()).toBe(0)
  })
})
