import { createSSRApp, defineComponent, effectScope, h, nextTick } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, describe, expect, it, vi } from 'vitest'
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

describe('useColorMode (vue)', () => {
  it('hydrates with the server preference, then follows the store until unmount', async () => {
    const { colorMode, listeners } = createStore()
    const seen: string[] = []
    let choose!: ColorMode['setPreference']
    const App = defineComponent(() => {
      const { preference, mode, setPreference } = useColorMode(colorMode, {
        serverPreference: 'dark',
      })
      choose = setPreference
      return () => {
        const text = `${preference.value} ${mode.value}`
        seen.push(text)
        return h('span', text)
      }
    })

    const container = document.createElement('div')
    document.body.append(container)
    cleanups.push(() => container.remove())
    container.innerHTML = await renderToString(createSSRApp(App))
    expect(container.textContent).toBe('dark dark')

    seen.length = 0
    const warn = vi.spyOn(console, 'warn')
    const error = vi.spyOn(console, 'error')
    cleanups.push(() => {
      warn.mockRestore()
      error.mockRestore()
    })
    const app = createSSRApp(App)
    app.mount(container)
    await nextTick()
    expect(warn).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()
    expect(seen[0]).toBe('dark dark')
    expect(container.textContent).toBe('light light')

    choose('system')
    await nextTick()
    expect(container.textContent).toBe('system light')
    expect(listeners()).toBe(1)

    app.unmount()
    expect(listeners()).toBe(0)
  })

  it('follows the store at once in an effect scope, until the scope stops', () => {
    const { colorMode, listeners } = createStore()
    const scope = effectScope()
    const { preference } = scope.run(() => useColorMode(colorMode, { serverPreference: 'dark' }))!
    expect(preference.value).toBe('light')
    colorMode.setPreference('system')
    expect(preference.value).toBe('system')
    expect(listeners()).toBe(1)
    scope.stop()
    expect(listeners()).toBe(0)
  })
})
