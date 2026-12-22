import { flush } from 'solid-js'
import { render } from '@solidjs/web'
import { createColorMode, useColorMode } from '../src/color-mode'
import type { ColorMode } from '../src/color-mode'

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

describe('useColorMode (solid)', () => {
  it('follows the store from mount until disposal', () => {
    const { colorMode, listeners } = createStore()
    function App() {
      const { preference, mode, setPreference } = useColorMode(colorMode, {
        serverPreference: 'dark',
      })
      return (
        <button type="button" onClick={() => setPreference('system')}>
          {`${preference()} ${mode()}`}
        </button>
      )
    }

    const container = document.createElement('div')
    document.body.append(container)
    cleanups.push(() => container.remove())
    const dispose = render(() => <App />, container)
    flush()
    expect(container.textContent).toBe('light light')

    container.querySelector('button')!.click()
    flush()
    expect(container.textContent).toBe('system light')
    expect(listeners()).toBe(1)

    dispose()
    expect(listeners()).toBe(0)
  })
})
