import * as React from 'react'
import { act } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createColorMode, useColorMode } from '../src/color-mode'
import type { ColorMode } from '../src/color-mode'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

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

describe('useColorMode (react-next)', () => {
  it('hydrates with the server preference, then follows the store until unmount', async () => {
    const { colorMode, listeners } = createStore()
    const seen: string[] = []
    function App() {
      const { preference, mode, setPreference } = useColorMode(colorMode, {
        serverPreference: 'dark',
      })
      seen.push(`${preference} ${mode}`)
      return (
        <button type="button" onClick={() => setPreference('system')}>
          {`${preference} ${mode}`}
        </button>
      )
    }

    const container = document.createElement('div')
    document.body.append(container)
    cleanups.push(() => container.remove())
    container.innerHTML = renderToString(<App />)
    expect(container.textContent).toBe('dark dark')

    seen.length = 0
    const onRecoverableError = vi.fn()
    let root!: ReturnType<typeof hydrateRoot>
    await act(async () => {
      root = hydrateRoot(container, <App />, { onRecoverableError })
    })
    expect(onRecoverableError).not.toHaveBeenCalled()
    expect(seen[0]).toBe('dark dark')
    expect(container.textContent).toBe('light light')

    await act(async () => container.querySelector('button')!.click())
    expect(container.textContent).toBe('system light')
    expect(listeners()).toBe(1)

    act(() => root.unmount())
    expect(listeners()).toBe(0)
  })
})
