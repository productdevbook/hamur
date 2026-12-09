import { describe, expect, it, vi } from 'vitest'
import { createSSRApp, defineComponent, effectScope, h, ref } from 'vue'
import { useMediaQuery } from '../../src/unstable-use-media-query'
import { act, isJSDOM, render, screen } from './helpers'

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

// Upstream's tests, with Vue's hook returning a ref: the component calls it in `setup`.
const Test = defineComponent({
  props: {
    query: { type: String, required: true },
    options: { type: Object as () => useMediaQuery.Options, required: true },
  },
  setup(props) {
    const matches = useMediaQuery(
      () => props.query,
      () => props.options,
    )
    return () => h('span', { 'data-testid': 'result' }, String(matches.value))
  },
})

describe('useMediaQuery', () => {
  it('returns defaultMatches when matchMedia is unavailable', async () => {
    await render(() => h(Test, { query: '(min-width: 600px)', options: { matchMedia: null! } }))

    expect(screen.getByTestId('result')).toHaveTextContent('false')

    await render(() =>
      h(Test, {
        query: '(min-width: 600px)',
        options: { matchMedia: null!, defaultMatches: true },
      }),
    )

    expect(screen.getAllByTestId('result')[1]).toHaveTextContent('true')
  })

  it('subscribes to the provided matchMedia and updates on change', async () => {
    const media = createMatchMedia(false)

    const { unmount } = await render(() =>
      h(Test, { query: '@media (min-width: 600px)', options: { matchMedia: media.matchMedia } }),
    )

    expect(media.matchMedia).toHaveBeenCalledWith('(min-width: 600px)')
    expect(screen.getByTestId('result')).toHaveTextContent('false')
    expect(media.listeners.size).toBe(1)

    await act(async () => {
      media.setMatches(true)
    })

    expect(screen.getByTestId('result')).toHaveTextContent('true')

    unmount()

    expect(media.listeners.size).toBe(0)
  })

  // Server rendering runs in Node; `vue/server-renderer` does not load in the browser.
  it.skipIf(!isJSDOM)('uses ssrMatchMedia for the server snapshot', async () => {
    const { renderToString } = await import('vue/server-renderer')
    const ssrMatchMedia = vi.fn(() => ({ matches: true }))

    const html = await renderToString(
      createSSRApp(() => h(Test, { query: '(min-width: 600px)', options: { ssrMatchMedia } })),
    )

    expect(ssrMatchMedia).toHaveBeenCalledWith('(min-width: 600px)')
    expect(html).toContain('>true</span>')
  })

  it.skipIf(!isJSDOM)(
    'uses the client matchMedia result as the server snapshot when noSsr is set',
    async () => {
      const { renderToString } = await import('vue/server-renderer')
      const media = createMatchMedia(true)

      const withNoSsr = await renderToString(
        createSSRApp(() =>
          h(Test, {
            query: '(min-width: 600px)',
            options: { matchMedia: media.matchMedia, defaultMatches: false, noSsr: true },
          }),
        ),
      )

      expect(withNoSsr).toContain('>true</span>')

      const withoutNoSsr = await renderToString(
        createSSRApp(() =>
          h(Test, {
            query: '(min-width: 600px)',
            options: { matchMedia: media.matchMedia, defaultMatches: false },
          }),
        ),
      )

      expect(withoutNoSsr).toContain('>false</span>')
    },
  )

  it('renders defaultMatches first and the browser answer after mounting, without noSsr', async () => {
    const media = createMatchMedia(true)
    const seen: boolean[] = []
    const Probe = defineComponent({
      setup() {
        const matches = useMediaQuery('(min-width: 600px)', { matchMedia: media.matchMedia })
        return () => {
          seen.push(matches.value)
          return h('span', { 'data-testid': 'result' }, String(matches.value))
        }
      },
    })

    await render(() => h(Probe))

    expect(seen[0]).toBe(false)
    expect(screen.getByTestId('result')).toHaveTextContent('true')
  })

  it('subscribes again when the query changes and drops the previous listener', async () => {
    const first = createMatchMedia(false)
    const second = createMatchMedia(true)
    const media = ref(first.matchMedia)

    const { setProps } = await render(
      (props: { query: string }) =>
        h(Test, { query: props.query, options: { matchMedia: media.value } }),
      { query: '(min-width: 600px)' },
    )
    expect(first.listeners.size).toBe(1)
    expect(screen.getByTestId('result')).toHaveTextContent('false')

    media.value = second.matchMedia
    await setProps({ query: '(min-width: 900px)' })

    expect(second.matchMedia).toHaveBeenCalledWith('(min-width: 900px)')
    expect(first.listeners.size).toBe(0)
    expect(second.listeners.size).toBe(1)
    expect(screen.getByTestId('result')).toHaveTextContent('true')
  })

  it('subscribes at once outside a component and unsubscribes when the scope stops', () => {
    const media = createMatchMedia(true)
    const scope = effectScope()

    const matches = scope.run(() =>
      useMediaQuery('(min-width: 600px)', { matchMedia: media.matchMedia }),
    )!

    expect(matches.value).toBe(true)
    expect(media.listeners.size).toBe(1)

    media.setMatches(false)
    expect(matches.value).toBe(false)

    scope.stop()
    expect(media.listeners.size).toBe(0)
  })
})
