import {
  Component,
  Directive,
  PLATFORM_ID,
  createComponent,
  provideZonelessChangeDetection,
  signal,
} from '@angular/core'
import type { Signal } from '@angular/core'
import { createApplication } from '@angular/platform-browser'
import { describe, expect, it, vi } from 'vitest'
import { useMediaQuery } from '../src/unstable-use-media-query'
import type { UseMediaQueryOptions } from '../src/unstable-use-media-query'
import { flush, render, track } from './helpers'

function createMatchMedia(initialMatches: boolean) {
  const listeners = new Set<() => void>()
  const mediaQueryList = {
    matches: initialMatches,
    addEventListener: vi.fn((_type: string, listener: () => void) => {
      listeners.add(listener)
    }),
    removeEventListener: vi.fn((_type: string, listener: () => void) => {
      listeners.delete(listener)
    }),
  }
  const matchMedia = vi.fn(() => mediaQueryList) as unknown as typeof window.matchMedia
  return {
    matchMedia,
    listeners,
    setMatches(matches: boolean) {
      mediaQueryList.matches = matches
      listeners.forEach((listener) => listener())
    },
  }
}

/** Mounts a directive that calls `useMediaQuery` and returns the signal it got. */
async function mount(query: string | Signal<string>, options: UseMediaQueryOptions) {
  let matches!: Signal<boolean>
  @Directive({ selector: '[testMedia]' })
  class Media {
    constructor() {
      matches = useMediaQuery(query, options)
    }
  }
  @Component({ imports: [Media], template: `<i testMedia></i>` })
  class MediaHost {}
  const result = await render(MediaHost)
  return { ...result, matches }
}

describe('useMediaQuery smoke', () => {
  it('returns defaultMatches when matchMedia is unavailable', async () => {
    const without = await mount('(min-width: 600px)', { matchMedia: null! })
    expect(without.matches()).toBe(false)
    const withDefault = await mount('(min-width: 600px)', {
      matchMedia: null!,
      defaultMatches: true,
    })
    expect(withDefault.matches()).toBe(true)
  })

  it('subscribes to the provided matchMedia, follows changes and unsubscribes on destroy', async () => {
    const media = createMatchMedia(false)
    const { matches, unmount } = await mount('@media (min-width: 600px)', {
      matchMedia: media.matchMedia,
    })
    expect(media.matchMedia).toHaveBeenCalledWith('(min-width: 600px)')
    expect(media.listeners.size).toBe(1)
    expect(matches()).toBe(false)
    media.setMatches(true)
    expect(matches()).toBe(true)
    unmount()
    expect(media.listeners.size).toBe(0)
  })

  it('follows a query signal and leaves the old query list', async () => {
    const first = createMatchMedia(false)
    const second = createMatchMedia(true)
    const lists: Record<string, ReturnType<typeof createMatchMedia>> = { a: first, b: second }
    const query = signal('a')
    const matchMedia = vi.fn((name: string) =>
      (lists[name].matchMedia as (q: string) => unknown)(name),
    ) as unknown as typeof window.matchMedia
    let matches!: Signal<boolean>
    @Directive({ selector: '[testQuery]' })
    class Query {
      constructor() {
        matches = useMediaQuery(query, { matchMedia })
      }
    }
    @Component({ imports: [Query], template: `<i testQuery></i>` })
    class QueryHost {}
    await render(QueryHost)
    expect(matches()).toBe(false)
    expect(first.listeners.size).toBe(1)
    query.set('b')
    await flush()
    expect(matches()).toBe(true)
    expect(first.listeners.size).toBe(0)
    expect(second.listeners.size).toBe(1)
    second.setMatches(false)
    expect(matches()).toBe(false)
  })

  it('reads the change of the list through the signal', async () => {
    const media = createMatchMedia(false)
    let matches!: Signal<boolean>
    @Directive({ selector: '[testChange]' })
    class Change {
      constructor() {
        matches = useMediaQuery('(min-width: 600px)', { matchMedia: media.matchMedia })
      }
    }
    @Component({ imports: [Change], template: `<i testChange></i>` })
    class ChangeHost {}
    await render(ChangeHost)
    expect(matches()).toBe(false)
    media.setMatches(true)
    expect(matches()).toBe(true)
    media.setMatches(false)
    expect(matches()).toBe(false)
  })

  describe('on the server', () => {
    async function onServer(options: UseMediaQueryOptions) {
      const app = await createApplication({
        providers: [provideZonelessChangeDetection(), { provide: PLATFORM_ID, useValue: 'server' }],
      })
      let matches!: Signal<boolean>
      @Component({ template: '' })
      class ServerHost {
        constructor() {
          matches = useMediaQuery('(min-width: 600px)', options)
        }
      }
      const ref = createComponent(ServerHost, { environmentInjector: app.injector })
      track(app, () => {
        ref.destroy()
        app.destroy()
      })
      return matches
    }

    it('uses ssrMatchMedia for the server snapshot', async () => {
      const ssrMatchMedia = vi.fn(() => ({ matches: true }))
      const matches = await onServer({ ssrMatchMedia })
      expect(matches()).toBe(true)
      expect(ssrMatchMedia).toHaveBeenCalledWith('(min-width: 600px)')
    })

    it('uses the client matchMedia result as the server snapshot when noSsr is set', async () => {
      const media = createMatchMedia(true)
      const withNoSsr = await onServer({
        matchMedia: media.matchMedia,
        defaultMatches: false,
        noSsr: true,
      })
      expect(withNoSsr()).toBe(true)
      const withoutNoSsr = await onServer({ matchMedia: media.matchMedia, defaultMatches: false })
      expect(withoutNoSsr()).toBe(false)
      // The server does not subscribe.
      expect(media.listeners.size).toBe(0)
    })
  })
})
