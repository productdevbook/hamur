import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import MediaQueryFixture from './fixtures/MediaQueryFixture.svelte'

const cleanups: (() => void)[] = []
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()))

async function render(props: { query: string; options?: Record<string, unknown> }) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state({ ...props })
  const app = mount(MediaQueryFixture, { target: container, props: current })
  let unmounted = false
  const dispose = () => {
    if (!unmounted) {
      unmounted = true
      unmount(app)
    }
  }
  cleanups.push(() => {
    dispose()
    container.remove()
  })
  await tick()
  return {
    result: () => container.querySelector('[data-testid=result]')?.textContent,
    update: async (next: Record<string, unknown>) => {
      Object.assign(current, next)
      await tick()
    },
    unmount: dispose,
  }
}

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

describe('Svelte useMediaQuery', () => {
  it('returns defaultMatches when matchMedia is unavailable', async () => {
    const query = '(min-width: 600px)'
    const without = await render({ query, options: { matchMedia: null } })
    expect(without.result()).toBe('false')

    const withDefault = await render({
      query,
      options: { matchMedia: null, defaultMatches: true },
    })
    expect(withDefault.result()).toBe('true')
  })

  it('strips a leading @media, subscribes and updates on change', async () => {
    const media = createMatchMedia(false)
    const view = await render({
      query: '@media (min-width: 600px)',
      options: { matchMedia: media.matchMedia },
    })

    expect(media.matchMedia).toHaveBeenCalledWith('(min-width: 600px)')
    expect(view.result()).toBe('false')
    expect(media.listeners.size).toBe(1)

    media.setMatches(true)
    await tick()
    expect(view.result()).toBe('true')

    view.unmount()
    expect(media.listeners.size).toBe(0)
  })

  it('subscribes again when the query changes', async () => {
    const media = createMatchMedia(false)
    const view = await render({
      query: '(min-width: 600px)',
      options: { matchMedia: media.matchMedia },
    })
    expect(media.listeners.size).toBe(1)

    await view.update({ query: '(min-width: 900px)' })
    expect(media.matchMedia).toHaveBeenLastCalledWith('(min-width: 900px)')
    expect(media.listeners.size).toBe(1)

    media.setMatches(true)
    await tick()
    expect(view.result()).toBe('true')
  })
})
