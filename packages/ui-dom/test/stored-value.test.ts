// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createStoredValue } from '../src/stored-value'
import type { StoredValueOptions } from '../src/stored-value'

const KEY = 'stored-value'
const parse = (raw: unknown) => (typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : null)
const create = (options: Partial<StoredValueOptions> = {}) =>
  createStoredValue(window, { storageKey: KEY, storage: 'local', ...options }, parse)
const stops: (() => void)[] = []
const watch = (options?: Partial<StoredValueOptions>) => {
  const onReceive = vi.fn()
  const stored = create(options)
  const stop = stored.watch(onReceive)
  stops.push(stop)
  return { stored, onReceive, stop }
}
const fromOtherTab = (key: string | null, newValue: string | null, storageArea = localStorage) =>
  window.dispatchEvent(new StorageEvent('storage', { key, newValue, storageArea }))
const restore = (persisted = true) =>
  window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted }))

class Channel {
  static open: Channel[] = []
  onmessage: ((event: { data: unknown }) => void) | null = null
  constructor(readonly name: string) {
    Channel.open.push(this)
  }
  postMessage(data: unknown) {
    for (const other of Channel.open) {
      if (other !== this && other.name === this.name) other.onmessage?.({ data })
    }
  }
  close() {
    Channel.open = Channel.open.filter((each) => each !== this)
  }
}

beforeEach(() => {
  localStorage.clear()
  Channel.open = []
  vi.stubGlobal('BroadcastChannel', Channel)
})

afterEach(() => {
  for (const stop of stops.splice(0)) stop()
  document.cookie = `${KEY}=; path=/; max-age=0`
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe.each([{ storage: 'local' as const }, { storage: 'cookie' as const }])(
  'a value in $storage',
  ({ storage }) => {
    it('is written and read back', () => {
      const { stored, onReceive } = watch({ storage })
      expect(create({ storage }).read()).toBeNull()
      stored.write('4')
      expect(create({ storage }).read()).toBe(4)
      expect(onReceive).not.toHaveBeenCalled()
    })

    it('is read again when the page comes back from the cache', () => {
      const { stored, onReceive } = watch({ storage })
      stored.write('4')
      restore(false)
      expect(onReceive).not.toHaveBeenCalled()
      restore()
      expect(onReceive).toHaveBeenCalledExactlyOnceWith(4, expect.any(Event))
    })
  },
)

it('takes what another tab wrote, removed or cleared, under its own key', () => {
  const { onReceive } = watch()
  fromOtherTab('other', '1')
  fromOtherTab(KEY, '1', sessionStorage)
  expect(onReceive).not.toHaveBeenCalled()
  fromOtherTab(KEY, '1')
  fromOtherTab(KEY, 'x')
  fromOtherTab(null, null)
  expect(onReceive.mock.calls.map(([value]) => value)).toEqual([1, null, null])
})

it('sends a cookie value to the other tabs and drops a malformed one', () => {
  const first = watch({ storage: 'cookie' })
  const second = watch({ storage: 'cookie' })
  first.stored.write('7')
  expect(second.onReceive).toHaveBeenCalledExactlyOnceWith(7, expect.anything())
  expect(first.onReceive).not.toHaveBeenCalled()
  new Channel(KEY).postMessage('x')
  expect(second.onReceive).toHaveBeenCalledTimes(1)
})

it('survives storage that throws, and then does not read it back', () => {
  localStorage.setItem(KEY, '1')
  const { stored, onReceive } = watch()
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('full')
  })
  expect(() => stored.write('2')).not.toThrow()
  restore()
  expect(onReceive).not.toHaveBeenCalled()
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  expect(create().read()).toBeNull()
})

it('keeps nothing without a key', () => {
  const write = vi.spyOn(Storage.prototype, 'setItem')
  const { stored, onReceive } = watch({ storageKey: null })
  stored.write('1')
  fromOtherTab(null, null)
  restore()
  expect(write).not.toHaveBeenCalled()
  expect(onReceive).not.toHaveBeenCalled()
  expect(create({ storageKey: null }).read()).toBeNull()
})

it('hears nothing once stopped', () => {
  const { stop, onReceive } = watch()
  const cookie = watch({ storage: 'cookie' })
  stop()
  cookie.stop()
  fromOtherTab(KEY, '1')
  restore()
  expect(onReceive).not.toHaveBeenCalled()
  expect(Channel.open).toEqual([])
})
