// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ColorModeOptions, ColorModePreference } from '@hamur/ui-core'
import { createColorMode } from '../src/color-mode'
import type { ColorMode } from '../src/color-mode'
import { getColorModePrehydrationScript } from '../src/color-mode-prehydration'

const KEY = 'color-mode'
const root = document.documentElement
const made: ColorMode[] = []
const make = (options?: ColorModeOptions) => {
  const colorMode = createColorMode(options)
  made.push(colorMode)
  return colorMode
}

function stubSystem(dark: boolean) {
  const list = Object.assign(new EventTarget(), { matches: dark })
  vi.stubGlobal('matchMedia', () => list)
  return (next: boolean) => {
    list.matches = next
    list.dispatchEvent(new Event('change'))
  }
}

class Channel {
  static open: Channel[] = []
  static sent: unknown[] = []
  onmessage: ((event: MessageEvent) => void) | null = null
  constructor(readonly name: string) {
    Channel.open.push(this)
  }
  postMessage(data: unknown) {
    if (!Channel.open.includes(this)) throw new Error('closed')
    Channel.sent.push(data)
    for (const other of Channel.open) {
      if (other !== this && other.name === this.name) {
        other.onmessage?.(new MessageEvent('message', { data }))
      }
    }
  }
  close() {
    Channel.open = Channel.open.filter((each) => each !== this)
  }
}

const fromOtherTab = (key: string | null, newValue: string | null, storageArea = localStorage) =>
  window.dispatchEvent(new StorageEvent('storage', { key, newValue, storageArea }))
const restore = (persisted: boolean) =>
  window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted }))
const setCookie = (value: string) => {
  document.cookie = `${KEY}=${value}; path=/`
}
const shown = () => ({
  mode: root.getAttribute('data-color-mode'),
  preference: root.getAttribute('data-color-mode-preference'),
  dark: root.classList.contains('dark'),
  scheme: root.style.colorScheme,
})
const as = (mode: 'light' | 'dark', preference: ColorModePreference) => ({
  mode,
  preference,
  dark: mode === 'dark',
  scheme: mode,
})

function reset() {
  for (const { name } of Array.from(root.attributes)) root.removeAttribute(name)
  document.head.innerHTML = ''
}

beforeEach(() => {
  reset()
  localStorage.clear()
  Channel.open = []
  Channel.sent = []
  vi.stubGlobal('BroadcastChannel', Channel)
  stubSystem(false)
})

afterEach(() => {
  for (const colorMode of made.splice(0)) colorMode.destroy()
  document.cookie = `${KEY}=; path=/; max-age=0`
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('createColorMode', () => {
  it('shows the stored choice and writes nothing to storage on load', () => {
    localStorage.setItem(KEY, 'dark')
    const write = vi.spyOn(Storage.prototype, 'setItem')
    const colorMode = make()
    expect(colorMode.getSnapshot()).toEqual({
      preference: 'dark',
      mode: 'dark',
      systemMode: 'light',
      forced: false,
    })
    expect(shown()).toEqual(as('dark', 'dark'))
    expect(write).not.toHaveBeenCalled()
  })

  it('keeps no choice for a reader who made none', () => {
    stubSystem(true)
    make()
    expect(shown()).toEqual(as('dark', 'system'))
    expect(localStorage.getItem(KEY)).toBeNull()
  })

  it('goes through light, system, dark and system', () => {
    const colorMode = make()
    for (const [preference, mode] of [
      ['light', 'light'],
      ['system', 'light'],
      ['dark', 'dark'],
      ['system', 'light'],
    ] as const) {
      colorMode.setPreference(preference)
      expect(colorMode.getSnapshot()).toMatchObject({ preference, mode })
      expect(shown()).toEqual(as(mode, preference))
      expect(localStorage.getItem(KEY)).toBe(preference)
    }
  })

  it('stores the default preference when the reader chooses it', () => {
    make().setPreference('system')
    expect(localStorage.getItem(KEY)).toBe('system')
  })

  it('ignores a value that is not a preference', () => {
    make().setPreference('blue' as ColorModePreference)
    expect(shown()).toEqual(as('light', 'system'))
    expect(localStorage.getItem(KEY)).toBeNull()
  })

  it('writes the root before subscribers and the callback run', () => {
    const calls: unknown[] = []
    const colorMode = make({
      onColorModeChange: (state, details) => calls.push(['callback', state.mode, details.reason]),
    })
    const unsubscribe = colorMode.subscribe((state) => calls.push([shown().mode, state.mode]))
    colorMode.setPreference('dark')
    expect(calls).toEqual([
      ['dark', 'dark'],
      ['callback', 'dark', 'none'],
    ])
    colorMode.setPreference('dark')
    expect(calls).toHaveLength(2)
    unsubscribe()
    colorMode.setPreference('light')
    expect(calls).toHaveLength(3)
  })

  it('keeps the same snapshot until the state changes', () => {
    const colorMode = make()
    const before = colorMode.getSnapshot()
    colorMode.setPreference('system')
    expect(colorMode.getSnapshot()).toBe(before)
    colorMode.setPreference('light')
    expect(colorMode.getSnapshot()).not.toBe(before)
  })

  it('follows the system without a subscriber, and only under `system`', () => {
    const setSystem = stubSystem(false)
    const onColorModeChange = vi.fn()
    const colorMode = make({ onColorModeChange })
    setSystem(true)
    expect(shown()).toEqual(as('dark', 'system'))
    expect(onColorModeChange.mock.lastCall![1].reason).toBe('media')
    colorMode.setPreference('dark')
    setSystem(false)
    expect(shown()).toEqual(as('dark', 'dark'))
    expect(colorMode.getSnapshot().systemMode).toBe('light')
    colorMode.setPreference('system')
    expect(shown()).toEqual(as('light', 'system'))
  })

  it('leaves the other classes and styles of the root', () => {
    root.className = 'app dark'
    root.style.setProperty('--a', '1')
    const colorMode = make()
    expect(root.className).toBe('app')
    colorMode.setPreference('dark')
    expect(root.className).toBe('app dark')
    expect(root.style.getPropertyValue('--a')).toBe('1')
  })

  it('writes several classes, or none for `null`', () => {
    make({ darkClass: 'night theme-dark', defaultPreference: 'dark' })
    expect(root.className).toBe('night theme-dark')
    reset()
    make({ darkClass: null, defaultPreference: 'dark' })
    expect(root.hasAttribute('class')).toBe(false)
    expect(root.style.colorScheme).toBe('dark')
  })

  it('shows `forcedMode` and leaves the stored choice', () => {
    localStorage.setItem(KEY, 'dark')
    const colorMode = make({ forcedMode: 'light' })
    expect(shown()).toEqual(as('light', 'dark'))
    expect(colorMode.getSnapshot().forced).toBe(true)
    colorMode.setPreference('system')
    expect(shown()).toEqual(as('light', 'dark'))
    expect(localStorage.getItem(KEY)).toBe('dark')
  })

  it('updates every `theme-color` meta', () => {
    document.head.innerHTML =
      '<meta name="theme-color" media="(prefers-color-scheme: light)" content="a">' +
      '<meta name="theme-color" media="(prefers-color-scheme: dark)" content="b">'
    const colorMode = make({ themeColor: { light: '#fff', dark: '#000' } })
    const contents = () => Array.from(document.head.querySelectorAll('meta'), (m) => m.content)
    expect(contents()).toEqual(['#fff', '#fff'])
    colorMode.setPreference('dark')
    expect(contents()).toEqual(['#000', '#000'])
  })

  it('adds one `theme-color` meta when there is none, and none without `themeColor`', () => {
    make()
    expect(document.head.childElementCount).toBe(0)
    make({ themeColor: { light: '#fff', dark: '#000' } }).setPreference('dark')
    expect(document.head.innerHTML).toBe('<meta name="theme-color" content="#000">')
  })

  it('keeps nothing without a key', () => {
    localStorage.setItem(KEY, 'dark')
    const colorMode = make({ storageKey: null })
    expect(shown()).toEqual(as('light', 'system'))
    colorMode.setPreference('light')
    restore(true)
    fromOtherTab(null, null)
    expect(shown()).toEqual(as('light', 'light'))
    expect(localStorage.getItem(KEY)).toBe('dark')
  })

  it('applies a choice for the page when storage throws', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('off', 'SecurityError')
    })
    const colorMode = make()
    expect(shown()).toEqual(as('light', 'system'))
    colorMode.setPreference('dark')
    expect(shown()).toEqual(as('dark', 'dark'))
    restore(true)
    expect(shown()).toEqual(as('dark', 'dark'))
  })

  it('keeps a choice that did not fit in storage over the one stored before', () => {
    localStorage.setItem(KEY, 'light')
    const colorMode = make()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    colorMode.setPreference('dark')
    restore(true)
    expect(shown()).toEqual(as('dark', 'dark'))
  })

  it('works without `matchMedia`', () => {
    vi.stubGlobal('matchMedia', undefined)
    make()
    expect(shown()).toEqual(as('light', 'system'))
  })
})

describe('other tabs', () => {
  it('applies a `storage` event and does not write it again', () => {
    const onColorModeChange = vi.fn()
    make({ onColorModeChange })
    const write = vi.spyOn(Storage.prototype, 'setItem')
    fromOtherTab(KEY, 'dark')
    expect(shown()).toEqual(as('dark', 'dark'))
    expect(onColorModeChange).toHaveBeenCalledTimes(1)
    expect(onColorModeChange.mock.lastCall![1].reason).toBe('storage')
    expect(write).not.toHaveBeenCalled()
  })

  it.each([
    { name: 'a removed key', key: KEY },
    { name: '`clear()`', key: null },
  ])('returns to the default after $name', ({ key }) => {
    localStorage.setItem(KEY, 'dark')
    make()
    expect(shown()).toEqual(as('dark', 'dark'))
    fromOtherTab(key, null)
    expect(shown()).toEqual(as('light', 'system'))
  })

  it('reports only the choice a subscriber made in answer to another tab', () => {
    const calls: unknown[] = []
    const colorMode = make({
      onColorModeChange: (state, details) => calls.push([state.preference, details.reason]),
    })
    colorMode.subscribe((state) => {
      if (state.preference === 'dark') colorMode.setPreference('light')
    })
    fromOtherTab(KEY, 'dark')
    expect(colorMode.getSnapshot().preference).toBe('light')
    expect(shown()).toEqual(as('light', 'light'))
    expect(calls).toEqual([['light', 'none']])
  })

  it('ignores another key and `sessionStorage`', () => {
    make()
    fromOtherTab('theme', 'dark')
    fromOtherTab(KEY, 'dark', sessionStorage)
    expect(shown()).toEqual(as('light', 'system'))
    fromOtherTab(KEY, 'dark')
    expect(shown()).toEqual(as('dark', 'dark'))
  })

  it('keeps a cookie and sends the choice once', () => {
    const first = make({ storage: 'cookie' })
    const second = make({ storage: 'cookie' })
    first.setPreference('dark')
    expect(document.cookie).toContain(`${KEY}=dark`)
    expect(localStorage.length).toBe(0)
    expect(second.getSnapshot().preference).toBe('dark')
    expect(Channel.sent).toEqual(['dark'])
  })

  it('ignores a message that is not a preference', () => {
    const colorMode = make({ storage: 'cookie' })
    colorMode.setPreference('dark')
    new Channel(KEY).postMessage({ mode: 'light' })
    expect(colorMode.getSnapshot().preference).toBe('dark')
    new Channel(KEY).postMessage('light')
    expect(colorMode.getSnapshot().preference).toBe('light')
  })

  it.each([
    { storage: 'local' as const, store: () => localStorage.setItem(KEY, 'dark') },
    { storage: 'cookie' as const, store: () => setCookie('dark') },
  ])('reads $storage storage again when the page is restored', ({ storage, store }) => {
    make({ storage })
    store()
    restore(false)
    expect(shown()).toEqual(as('light', 'system'))
    restore(true)
    expect(shown()).toEqual(as('dark', 'dark'))
  })

  it.each([{ storage: 'local' as const }, { storage: 'cookie' as const }])(
    'stops with $storage storage once destroyed',
    ({ storage }) => {
      const setSystem = stubSystem(false)
      const colorMode = make({ storage })
      const listener = vi.fn()
      colorMode.subscribe(listener)
      colorMode.destroy()
      setSystem(true)
      fromOtherTab(KEY, 'dark')
      if (storage === 'cookie') setCookie('dark')
      else localStorage.setItem(KEY, 'dark')
      restore(true)
      colorMode.setPreference('dark')
      expect(listener).not.toHaveBeenCalled()
      expect(shown()).toEqual(as('light', 'system'))
      expect(Channel.open).toEqual([])
    },
  )
})

describe('getServerSnapshot', () => {
  it('is the state of the choice the server read, the same object each time', () => {
    stubSystem(true)
    localStorage.setItem(KEY, 'light')
    const colorMode = make()
    expect(colorMode.getServerSnapshot()).toEqual({
      preference: 'system',
      mode: undefined,
      systemMode: undefined,
      forced: false,
    })
    expect(colorMode.getServerSnapshot('dark')).toMatchObject({ preference: 'dark', mode: 'dark' })
    expect(colorMode.getServerSnapshot('dark')).toBe(colorMode.getServerSnapshot('dark'))
    expect(colorMode.getServerSnapshot(null)).toBe(colorMode.getServerSnapshot())
  })
})

describe('getColorModePrehydrationScript', () => {
  // eslint-disable-next-line no-new-func
  const run = (options?: ColorModeOptions) =>
    new Function(getColorModePrehydrationScript(options))()
  const page = () => ({
    attributes: Array.from(root.attributes, ({ name, value }) => `${name}=${value}`).sort(),
    head: document.head.innerHTML,
  })
  const metas = '<meta name="theme-color" media="print" content="a"><meta name="theme-color">'

  const inputs = (['local', 'cookie'] as const).flatMap((storage) =>
    [null, 'light', 'dark', 'system', 'blue', '%E0%A4%A'].flatMap((stored) =>
      [false, true].flatMap((system) =>
        [
          {},
          { defaultPreference: 'dark' as const },
          { forcedMode: 'light' as const },
          { forcedMode: 'dark' as const },
          { storageKey: null },
          { darkClass: null },
          { darkClass: 'night app' },
          { themeColor: { light: '#fff', dark: '#000' } },
        ].map((options) => ({ storage, stored, system, options })),
      ),
    ),
  )

  it.each(inputs)(
    'writes what the store writes: $storage $stored, dark system $system, $options',
    ({ storage, stored, system, options }) => {
      stubSystem(system)
      if (stored !== null) {
        if (storage === 'local') localStorage.setItem(KEY, stored)
        else setCookie(stored)
      }
      const prepare = () => {
        reset()
        root.className = 'app dark'
        document.head.innerHTML = metas
      }
      prepare()
      run({ ...options, storage })
      const written = page()
      expect(written.attributes).toContainEqual(expect.stringMatching(/^data-color-mode=/))
      prepare()
      make({ ...options, storage })
      expect(written).toEqual(page())
    },
  )

  it('shows the stored choice', () => {
    localStorage.setItem(KEY, 'dark')
    run()
    expect(shown()).toEqual(as('dark', 'dark'))
  })

  it('finds its cookie among others', () => {
    document.cookie = 'my-theme=light; path=/'
    document.cookie = 'theme=dark; path=/'
    run({ storage: 'cookie', storageKey: 'theme' })
    for (const name of ['my-theme', 'theme']) document.cookie = `${name}=; path=/; max-age=0`
    expect(shown()).toEqual(as('dark', 'dark'))
  })

  it('adds the `theme-color` meta the store then uses', () => {
    const options = { themeColor: { light: '#fff', dark: '#000' } }
    run(options)
    make(options).setPreference('dark')
    expect(document.head.innerHTML).toBe('<meta name="theme-color" content="#000">')
  })

  it.each([{ storage: 'local' as const }, { storage: 'cookie' as const }])(
    'shows the default when $storage storage throws',
    ({ storage }) => {
      const off = () => {
        throw new DOMException('off', 'SecurityError')
      }
      vi.spyOn(window, 'localStorage', 'get').mockImplementation(off)
      vi.spyOn(document, 'cookie', 'get').mockImplementation(off)
      run({ storage, defaultPreference: 'dark' })
      expect(shown()).toEqual(as('dark', 'dark'))
    },
  )

  it('shows light without `matchMedia`', () => {
    vi.stubGlobal('matchMedia', undefined)
    run()
    expect(shown()).toEqual(as('light', 'system'))
  })

  it('cannot be closed by an option, and still reads it', () => {
    const storageKey = '</script><script>"\\\u2028'
    const script = getColorModePrehydrationScript({ storageKey, darkClass: '</script>' })
    expect(script).not.toMatch(/<\/|<script|<!--/i)
    localStorage.setItem(storageKey, 'dark')
    run({ storageKey })
    expect(shown()).toEqual(as('dark', 'dark'))
  })
})
