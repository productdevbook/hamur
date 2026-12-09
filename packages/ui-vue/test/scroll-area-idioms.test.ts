import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CSPProvider } from '../src/csp-provider'
import { DirectionProvider } from '../src/direction-provider'
import { ScrollArea, useScrollAreaRootContext } from '../src/scroll-area'

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockRestore(): void }[] = []
beforeEach(() => {
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  const logged = logs.flatMap((log) => log.mock.calls)
  for (const log of logs) log.mockRestore()
  expect(logged).toEqual([])
})

function mount(render: () => VNode | VNode[]) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  cleanups.push(() => {
    app.unmount()
    container.remove()
  })
  return container
}

const settle = async () => {
  await nextTick()
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
}
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement

const area = (
  rootProps: Record<string, unknown> = {},
  scrollbarProps: Record<string, unknown> = { keepMounted: true },
) =>
  h(ScrollArea.Root, { 'data-testid': 'root', ...rootProps }, () => [
    h(ScrollArea.Viewport, { 'data-testid': 'viewport' }, () =>
      h(ScrollArea.Content, { 'data-testid': 'content' }, () => 'Content'),
    ),
    h(ScrollArea.Scrollbar, { 'data-testid': 'scrollbar', ...scrollbarProps }, () =>
      h(ScrollArea.Thumb, { 'data-testid': 'thumb' }),
    ),
    h(ScrollArea.Corner, { 'data-testid': 'corner' }),
  ])

const serverTree = () => area({ overflowEdgeThreshold: 8 })

describe('ScrollArea: the idioms of the ScrollArea before the primitive', () => {
  it('renders the parts with their roles, ids, tab index and overflow styles', async () => {
    const container = mount(() => area())
    await settle()
    const root = byId(container, 'root')
    const viewport = byId(container, 'viewport')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('presentation')
    expect(root.style.position).toBe('relative')
    expect(viewport.getAttribute('data-id')).toMatch(/-viewport$/)
    expect(viewport.getAttribute('tabindex')).toBe('-1')
    expect(viewport.style.overflow).toBe('scroll')
    expect(byId(container, 'content').getAttribute('role')).toBe('presentation')
    expect(byId(container, 'scrollbar').getAttribute('data-id')).toMatch(/-scrollbar$/)
    expect(byId(container, 'scrollbar').getAttribute('aria-hidden')).toBe('true')
    expect(byId(container, 'scrollbar').getAttribute('data-orientation')).toBe('vertical')
    expect(byId(container, 'thumb').getAttribute('data-orientation')).toBe('vertical')
    const id = viewport.getAttribute('data-id')!.replace(/-viewport$/, '')
    expect(byId(container, 'scrollbar').getAttribute('data-id')).toBe(`${id}-scrollbar`)
  })

  it('puts the disabling class before the author class, as a string or a function of the state', async () => {
    const container = mount(() =>
      h(ScrollArea.Root, null, () => [
        h(ScrollArea.Viewport, { class: 'own', 'data-testid': 'a' }),
        h(ScrollArea.Viewport, {
          className: (state: { scrolling: boolean }) => (state.scrolling ? 'yes' : 'no'),
          'data-testid': 'b',
        }),
      ]),
    )
    await settle()
    expect(byId(container, 'a').className).toBe('base-ui-disable-scrollbar own')
    expect(byId(container, 'b').className).toBe('base-ui-disable-scrollbar no')
  })

  it('takes an object style and a style function on the viewport, over its own overflow', async () => {
    const container = mount(() =>
      h(ScrollArea.Root, null, () => [
        h(ScrollArea.Viewport, { style: { width: '10px' }, 'data-testid': 'a' }),
        h(ScrollArea.Viewport, {
          style: (state: { scrolling: boolean }) => ({ height: state.scrolling ? '1px' : '2px' }),
          'data-testid': 'b',
        }),
      ]),
    )
    await settle()
    expect(byId(container, 'a').style.width).toBe('10px')
    expect(byId(container, 'a').style.overflow).toBe('scroll')
    expect(byId(container, 'b').style.height).toBe('2px')
  })

  it('renders a scrollbar only with keepMounted when nothing overflows, in its orientation', async () => {
    const container = mount(() => [
      area({}, { keepMounted: false }),
      h(ScrollArea.Root, null, () =>
        h(
          ScrollArea.Scrollbar,
          { orientation: 'horizontal', keepMounted: true, 'data-testid': 'h' },
          () => h(ScrollArea.Thumb, { 'data-testid': 'ht' }),
        ),
      ),
    ])
    await settle()
    expect(byId(container, 'scrollbar')).toBe(null)
    expect(byId(container, 'h').getAttribute('data-orientation')).toBe('horizontal')
    expect(byId(container, 'ht').getAttribute('data-orientation')).toBe('horizontal')
  })

  it('lets an author aria-hidden, even undefined, replace the scrollbar and corner one', async () => {
    const container = mount(() =>
      h(ScrollArea.Root, null, () => [
        h(ScrollArea.Scrollbar, {
          keepMounted: true,
          'aria-hidden': undefined,
          'data-testid': 'a',
        }),
        h(ScrollArea.Scrollbar, { keepMounted: true, 'aria-hidden': 'false', 'data-testid': 'b' }),
      ]),
    )
    await settle()
    expect(byId(container, 'b').getAttribute('aria-hidden')).toBe('false')
    expect(byId(container, 'a').hasAttribute('aria-hidden')).toBe(false)
  })

  it('renders as another element through render, as an element and a function of the state', async () => {
    const container = mount(() =>
      h(ScrollArea.Root, { render: h('section'), 'data-testid': 'root' }, () => [
        h(ScrollArea.Viewport, {
          'data-testid': 'viewport',
          render: (props: Record<string, unknown>, state: { hasOverflowX: boolean }) =>
            h('main', { ...props, 'data-x': String(state.hasOverflowX) }),
        }),
      ]),
    )
    await settle()
    expect(byId(container, 'root').tagName).toBe('SECTION')
    expect(byId(container, 'viewport').tagName).toBe('MAIN')
    expect(byId(container, 'viewport').getAttribute('data-x')).toBe('false')
  })

  it('exposes every part element as $el, and the root as rootRef', async () => {
    const refs = Object.fromEntries(
      ['root', 'viewport', 'content', 'scrollbar', 'thumb', 'corner'].map((name) => [
        name,
        ref<{ $el: HTMLElement; rootRef?: { current: HTMLElement | null } } | null>(null),
      ]),
    )
    const container = mount(() =>
      h(ScrollArea.Root, { ref: refs.root, 'data-testid': 'root' }, () => [
        h(ScrollArea.Viewport, { ref: refs.viewport, 'data-testid': 'viewport' }, () =>
          h(ScrollArea.Content, { ref: refs.content, 'data-testid': 'content' }),
        ),
        h(
          ScrollArea.Scrollbar,
          { ref: refs.scrollbar, keepMounted: true, 'data-testid': 'scrollbar' },
          () => h(ScrollArea.Thumb, { ref: refs.thumb, 'data-testid': 'thumb' }),
        ),
        h(ScrollArea.Corner, { ref: refs.corner, 'data-testid': 'corner' }),
      ]),
    )
    await settle()
    for (const name of ['root', 'viewport', 'content', 'scrollbar', 'thumb']) {
      expect(refs[name].value!.$el).toBe(byId(container, name))
    }
    expect(refs.root.value!.rootRef!.current).toBe(byId(container, 'root'))
  })

  it('accepts a number and an object for overflowEdgeThreshold', async () => {
    const container = mount(() => [
      area({ overflowEdgeThreshold: 8 }),
      h(ScrollArea.Root, { overflowEdgeThreshold: { xStart: 1, yEnd: 2 }, 'data-testid': 'r2' }),
    ])
    await settle()
    expect(byId(container, 'r2')).not.toBe(null)
  })

  it('reads the root through the context hook, and throws outside a root, a scrollbar and a viewport', async () => {
    const seen: unknown[] = []
    const Reader = {
      setup() {
        const root = useScrollAreaRootContext()
        return () => {
          seen.push([root.hovering, root.touchModality, typeof root.rootId])
          return null
        }
      },
    }
    mount(() => h(ScrollArea.Root, null, () => h(Reader)))
    await settle()
    expect(seen.at(-1)).toEqual([false, false, 'string'])

    for (const log of logs) {
      ;(log as unknown as { mockImplementation(fn: () => void): unknown }).mockImplementation(
        () => {},
      )
    }
    const errors: string[] = []
    for (const tree of [
      () => h(ScrollArea.Viewport),
      () => h(ScrollArea.Root, null, () => h(ScrollArea.Thumb)),
      () => h(ScrollArea.Root, null, () => h(ScrollArea.Content)),
    ]) {
      const app = createApp({ render: tree })
      app.config.errorHandler = (caught) => void errors.push(String(caught))
      app.mount(document.createElement('div'))
      app.unmount()
    }
    expect(errors[0]).toContain('ScrollAreaRootContext is missing')
    expect(errors[1]).toContain('ScrollAreaScrollbarContext is missing')
    expect(errors[2]).toContain('ScrollAreaViewportContext missing')
    for (const log of logs) log.mock.calls.length = 0
  })

  it('renders its style element with the CSP nonce, and not with disableStyleElements', async () => {
    const container = mount(() => [
      h(CSPProvider, { nonce: 'abc' }, () => area()),
      h(CSPProvider, { disableStyleElements: true }, () =>
        h(ScrollArea.Root, { 'data-testid': 'x' }),
      ),
    ])
    await settle()
    const styles = container.querySelectorAll('style')
    expect(styles).toHaveLength(1)
    expect(styles[0].getAttribute('nonce')).toBe('abc')
  })

  it('renders under an rtl DirectionProvider with no warning', async () => {
    const container = mount(() => h(DirectionProvider, { direction: 'rtl' }, () => area()))
    await settle()
    expect(byId(container, 'viewport')).not.toBe(null)
  })

  it('renders on the server and hydrates with no warning', async () => {
    const html = await renderToString(createSSRApp({ render: serverTree }))
    expect(html).toContain('role="presentation"')
    expect(html).toContain('data-id=')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render: serverTree })
    app.mount(container)
    await settle()
    cleanups.push(() => {
      app.unmount()
      container.remove()
    })
    expect(byId(container, 'viewport').style.overflow).toBe('scroll')
  })
})
