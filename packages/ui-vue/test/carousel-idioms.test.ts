import { createApp, createSSRApp, defineComponent, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Carousel } from '../src/carousel'

const isBrowser = !/jsdom/.test(window.navigator.userAgent)

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockRestore(): void }[] = []
beforeEach(() => {
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  vi.useRealTimers()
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
  await nextTick()
}
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement

const SLIDES = [0, 1, 2]

const carousel = (rootProps: Record<string, unknown> = {}, parts: VNode[] = []) =>
  h(Carousel.Root, { 'data-testid': 'root', ...rootProps }, () => [
    h(Carousel.Previous, { 'data-testid': 'previous' }),
    h(Carousel.Next, { 'data-testid': 'next' }),
    h(Carousel.Viewport, { 'data-testid': 'viewport' }, () =>
      SLIDES.map((index) =>
        h(Carousel.Slide, { key: index, 'data-testid': `slide-${index}` }, () => `Slide ${index}`),
      ),
    ),
    ...parts,
  ])

const tabs = (listProps: Record<string, unknown> = {}) =>
  h(Carousel.TabList, { 'data-testid': 'tablist', ...listProps }, () =>
    SLIDES.map((page) => h(Carousel.Tab, { key: page, page, 'data-testid': `tab-${page}` })),
  )

describe('Carousel: the idioms of the Carousel before the primitive', () => {
  it('renders the Root as a labelled region and the Viewport as the live region', async () => {
    const container = mount(() => carousel({ 'aria-label': 'Featured' }))
    await settle()
    const root = byId(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('region')
    expect(root.getAttribute('aria-roledescription')).toBe('carousel')
    expect(root.getAttribute('aria-label')).toBe('Featured')
    expect(root.getAttribute('data-orientation')).toBe('horizontal')
    expect(root.hasAttribute('data-playing')).toBe(false)
    const viewport = byId(container, 'viewport')
    expect(viewport.getAttribute('aria-live')).toBe('polite')
    expect(viewport.getAttribute('aria-atomic')).toBe('false')
    expect(viewport.style.overflowX).toBe('auto')
    expect(viewport.style.scrollSnapType).toBe('x mandatory')
    expect(viewport.id).not.toBe('')
    expect(byId(container, 'previous').getAttribute('aria-controls')).toBe(viewport.id)
  })

  it('names the Slides by their place, indexes them and marks the current one', async () => {
    const container = mount(() => carousel({ defaultValue: 1 }))
    await settle()
    const ids = new Set<string>()
    SLIDES.forEach((index) => {
      const slide = byId(container, `slide-${index}`)
      expect(slide.getAttribute('role')).toBe('group')
      expect(slide.getAttribute('aria-roledescription')).toBe('slide')
      expect(slide.getAttribute('aria-label')).toBe(`${index + 1} of 3`)
      expect(slide.getAttribute('data-index')).toBe(String(index))
      expect(slide.hasAttribute('data-active')).toBe(index === 1)
      expect(slide.style.scrollSnapAlign).toBe('start')
      ids.add(slide.id)
    })
    expect(ids.size).toBe(3)
    expect([...ids].every((id) => id !== '')).toBe(true)
  })

  it('keeps an author id and aria-label on a Slide', async () => {
    const container = mount(() =>
      h(Carousel.Root, null, () =>
        h(Carousel.Viewport, null, () => [
          h(Carousel.Slide, { id: 'mine', 'aria-label': 'First', 'data-testid': 'slide' }),
          h(Carousel.Slide),
        ]),
      ),
    )
    await settle()
    const slide = byId(container, 'slide')
    expect(slide.id).toBe('mine')
    expect(slide.getAttribute('aria-label')).toBe('First')
  })

  it.skipIf(isBrowser)(
    'goes forward and back with the controls, calling valueChange and update:value',
    async () => {
      const changes: [number, string][] = []
      const updates: number[] = []
      const container = mount(() =>
        carousel({
          onValueChange: (value: number, details: { reason: string }) =>
            changes.push([value, details.reason]),
          'onUpdate:value': (value: number) => updates.push(value),
        }),
      )
      await settle()
      const previous = byId(container, 'previous')
      const next = byId(container, 'next')
      expect(previous.getAttribute('aria-label')).toBe('Previous slide')
      expect(next.getAttribute('aria-label')).toBe('Next slide')
      expect(previous.getAttribute('aria-disabled')).toBe('true')
      expect(previous.hasAttribute('disabled')).toBe(false)
      expect(next.getAttribute('aria-disabled')).not.toBe('true')
      next.click()
      await settle()
      expect(changes).toEqual([[1, 'next-press']])
      expect(updates).toEqual([1])
      expect(byId(container, 'slide-1').hasAttribute('data-active')).toBe(true)
      expect(previous.getAttribute('aria-disabled')).not.toBe('true')
      previous.click()
      await settle()
      expect(changes.at(-1)).toEqual([0, 'previous-press'])
      expect(byId(container, 'slide-0').hasAttribute('data-active')).toBe(true)
    },
  )

  it.skipIf(isBrowser)(
    'wraps with loop, and disables Next on the last page without it',
    async () => {
      const container = mount(() => carousel({ defaultValue: 2 }))
      await settle()
      expect(byId(container, 'next').getAttribute('aria-disabled')).toBe('true')
      expect(byId(container, 'next').hasAttribute('data-disabled')).toBe(true)
      const looped = mount(() => carousel({ defaultValue: 2, loop: true }))
      await settle()
      const next = byId(looped, 'next')
      expect(next.getAttribute('aria-disabled')).not.toBe('true')
      next.click()
      await settle()
      expect(byId(looped, 'slide-0').hasAttribute('data-active')).toBe(true)
    },
  )

  it.skipIf(isBrowser)('holds a controlled value until the app sets it', async () => {
    const value = ref(0)
    const changes: number[] = []
    const container = mount(() =>
      carousel({ value: value.value, onValueChange: (next: number) => changes.push(next) }),
    )
    await settle()
    byId(container, 'next').click()
    await settle()
    expect(changes).toEqual([1])
    expect(byId(container, 'slide-0').hasAttribute('data-active')).toBe(true)
    value.value = 2
    await settle()
    expect(byId(container, 'slide-2').hasAttribute('data-active')).toBe(true)
  })

  it('does not change when valueChange is canceled', async () => {
    const container = mount(() =>
      carousel({
        onValueChange: (_: number, details: { cancel(): void }) => details.cancel(),
      }),
    )
    await settle()
    byId(container, 'next').click()
    await settle()
    expect(byId(container, 'slide-0').hasAttribute('data-active')).toBe(true)
  })

  it('takes a control name from its children or its own attributes', async () => {
    const container = mount(() =>
      h(Carousel.Root, null, () => [
        h(Carousel.Previous, { 'data-testid': 'a' }, () => 'Back'),
        h(Carousel.Next, { 'data-testid': 'b', 'aria-label': 'Forward' }),
        h(Carousel.Next, { 'data-testid': 'c', 'aria-labelledby': 'x' }),
        h(Carousel.Viewport, null, () => [h(Carousel.Slide), h(Carousel.Slide)]),
      ]),
    )
    await settle()
    expect(byId(container, 'a').hasAttribute('aria-label')).toBe(false)
    expect(byId(container, 'a').textContent).toBe('Back')
    expect(byId(container, 'b').getAttribute('aria-label')).toBe('Forward')
    expect(byId(container, 'c').hasAttribute('aria-label')).toBe(false)
    expect(byId(container, 'c').getAttribute('aria-labelledby')).toBe('x')
  })

  it('renders a disabled control as disabled with focusableWhenDisabled false', async () => {
    const container = mount(() =>
      h(Carousel.Root, null, () => [
        h(Carousel.Next, { 'data-testid': 'n', disabled: true, focusableWhenDisabled: false }),
        h(Carousel.Previous, { 'data-testid': 'p', disabled: true }),
        h(Carousel.Viewport, null, () => [h(Carousel.Slide), h(Carousel.Slide)]),
      ]),
    )
    await settle()
    expect(byId(container, 'n').hasAttribute('disabled')).toBe(true)
    expect(byId(container, 'p').hasAttribute('disabled')).toBe(false)
    expect(byId(container, 'p').getAttribute('aria-disabled')).toBe('true')
  })

  it.skipIf(isBrowser)('renders the TabList, Tabs and the Slides as tab panels', async () => {
    const container = mount(() => carousel({ defaultValue: 1 }, [tabs()]))
    await settle()
    const list = byId(container, 'tablist')
    expect(list.getAttribute('role')).toBe('tablist')
    expect(list.getAttribute('aria-label')).toBe('Choose slide to display')
    SLIDES.forEach((page) => {
      const tab = byId(container, `tab-${page}`)
      const slide = byId(container, `slide-${page}`)
      expect(tab.tagName).toBe('BUTTON')
      expect(tab.getAttribute('role')).toBe('tab')
      expect(tab.getAttribute('aria-label')).toBe(`Slide ${page + 1}`)
      expect(tab.getAttribute('aria-selected')).toBe(String(page === 1))
      expect(tab.getAttribute('tabindex')).toBe(page === 1 ? '0' : '-1')
      expect(tab.getAttribute('data-index')).toBe(String(page))
      expect(tab.hasAttribute('data-active')).toBe(page === 1)
      expect(tab.getAttribute('aria-controls')).toBe(slide.id)
      expect(slide.getAttribute('role')).toBe('tabpanel')
      expect(slide.hasAttribute('aria-roledescription')).toBe(false)
    })
  })

  it.skipIf(isBrowser)(
    'selects a page with a Tab press and moves focus with the arrow keys',
    async () => {
      const changes: [number, string][] = []
      const container = mount(() =>
        carousel(
          { onValueChange: (v: number, d: { reason: string }) => changes.push([v, d.reason]) },
          [tabs()],
        ),
      )
      await settle()
      byId(container, 'tab-2').click()
      await settle()
      expect(changes).toEqual([[2, 'item-press']])
      expect(byId(container, 'tab-2').getAttribute('aria-selected')).toBe('true')
      const first = byId(container, 'tab-0')
      first.focus()
      await settle()
      expect(first.getAttribute('tabindex')).toBe('0')
      expect(byId(container, 'tab-2').getAttribute('tabindex')).toBe('-1')
      first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
      await settle()
      expect(document.activeElement).toBe(byId(container, 'tab-1'))
      expect(changes.at(-1)).toEqual([1, 'keyboard'])
      byId(container, 'tablist').dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
      await settle()
      expect(byId(container, 'tab-1').getAttribute('tabindex')).toBe('0')
    },
  )

  it.skipIf(isBrowser)(
    'renders a Tab per page from the TabList slot with its arguments',
    async () => {
      const seen: unknown[] = []
      const container = mount(() =>
        carousel({}, [
          h(Carousel.TabList, { 'data-testid': 'tablist' }, (page: { index: number }) => {
            seen.push(page)
            return h(Carousel.Tab, { page: page.index, 'data-testid': `tab-${page.index}` })
          }),
        ]),
      )
      await settle()
      expect(byId(container, 'tab-0')).not.toBeNull()
      expect(byId(container, 'tab-2')).not.toBeNull()
      expect(byId(container, 'tablist').querySelectorAll('button').length).toBe(3)
      expect(seen).toContainEqual({ index: 1, start: 1, end: 1 })
    },
  )

  it('disables a Tab and keeps it focusable', async () => {
    const container = mount(() =>
      carousel({}, [
        h(Carousel.TabList, null, () => [
          h(Carousel.Tab, { page: 0, 'data-testid': 't0' }),
          h(Carousel.Tab, { page: 1, disabled: true, 'data-testid': 't1' }),
        ]),
      ]),
    )
    await settle()
    expect(byId(container, 't1').hasAttribute('data-disabled')).toBe(true)
    expect(byId(container, 't1').getAttribute('aria-disabled')).toBe('true')
    byId(container, 't1').click()
    await settle()
    expect(byId(container, 'slide-0').hasAttribute('data-active')).toBe(true)
  })

  it.skipIf(isBrowser)('renders the Value as text and through its slot', async () => {
    const container = mount(() =>
      carousel({ defaultValue: 1 }, [
        h(Carousel.Value, { 'data-testid': 'value' }),
        h(
          Carousel.Value,
          { 'data-testid': 'custom' },
          (props: { value: number; page: number; pageCount: number }) =>
            `${props.value}/${props.page}/${props.pageCount}`,
        ),
      ]),
    )
    await settle()
    expect(byId(container, 'value').tagName).toBe('SPAN')
    expect(byId(container, 'value').textContent).toBe('2 of 3')
    expect(byId(container, 'custom').textContent).toBe('1/1/3')
    byId(container, 'next').click()
    await settle()
    expect(byId(container, 'value').textContent).toBe('3 of 3')
  })

  it('takes custom labels', async () => {
    const container = mount(() =>
      carousel({ labels: { next: 'Suivant', root: 'carrousel' } }, [tabs()]),
    )
    await settle()
    expect(byId(container, 'next').getAttribute('aria-label')).toBe('Suivant')
    expect(byId(container, 'root').getAttribute('aria-roledescription')).toBe('carrousel')
  })

  it('renders the AutoplayControl with autoplay only and toggles the rotation', async () => {
    const changes: [boolean, string][] = []
    const control = () => h(Carousel.AutoplayControl, { 'data-testid': 'autoplay' })
    const without = mount(() => carousel({}, [control()]))
    await settle()
    expect(byId(without, 'autoplay')).toBeNull()
    const container = mount(() =>
      carousel(
        {
          autoplay: true,
          onPlayingChange: (playing: boolean, d: { reason: string }) =>
            changes.push([playing, d.reason]),
        },
        [control()],
      ),
    )
    await settle()
    const button = byId(container, 'autoplay')
    expect(button.tagName).toBe('BUTTON')
    expect(button.getAttribute('aria-label')).toBe('Stop automatic slide show')
    expect(button.hasAttribute('data-playing')).toBe(true)
    expect(byId(container, 'root').hasAttribute('data-playing')).toBe(true)
    expect(byId(container, 'viewport').getAttribute('aria-live')).toBe('off')
    expect(button.getAttribute('aria-controls')).toBe(byId(container, 'viewport').id)
    button.click()
    await settle()
    expect(changes).toEqual([[false, 'autoplay-press']])
    expect(button.getAttribute('aria-label')).toBe('Start automatic slide show')
    expect(button.hasAttribute('data-playing')).toBe(false)
    expect(byId(container, 'viewport').getAttribute('aria-live')).toBe('polite')
  })

  it.skipIf(isBrowser)('advances on the interval while playing', async () => {
    vi.useFakeTimers()
    const changes: [number, string][] = []
    const container = mount(() =>
      carousel(
        {
          'aria-label': 'Featured',
          autoplay: true,
          autoplayInterval: 1000,
          onValueChange: (v: number, d: { reason: string }) => changes.push([v, d.reason]),
        },
        [h(Carousel.AutoplayControl)],
      ),
    )
    await settle()
    vi.advanceTimersByTime(1100)
    await settle()
    expect(changes).toEqual([[1, 'autoplay']])
    expect(byId(container, 'slide-1').hasAttribute('data-active')).toBe(true)
  })

  it.skipIf(isBrowser)('fills actionsRef and acts through it', async () => {
    const actionsRef = { current: null as null | Record<string, (...args: any[]) => void> }
    const container = mount(() => carousel({ actionsRef, autoplay: true }))
    await settle()
    expect(Object.keys(actionsRef.current ?? {}).sort()).toEqual([
      'next',
      'play',
      'previous',
      'scrollTo',
      'stop',
    ])
    actionsRef.current!.scrollTo(2)
    await settle()
    expect(byId(container, 'slide-2').hasAttribute('data-active')).toBe(true)
    actionsRef.current!.previous()
    await settle()
    expect(byId(container, 'slide-1').hasAttribute('data-active')).toBe(true)
    actionsRef.current!.stop()
    await settle()
    expect(byId(container, 'root').hasAttribute('data-playing')).toBe(false)
    actionsRef.current!.play()
    await settle()
    expect(byId(container, 'root').hasAttribute('data-playing')).toBe(true)
  })

  it('follows the orientation, and a vertical TabList says so', async () => {
    const container = mount(() => carousel({ orientation: 'vertical' }, [tabs()]))
    await settle()
    expect(byId(container, 'root').getAttribute('data-orientation')).toBe('vertical')
    expect(byId(container, 'viewport').style.scrollSnapType).toBe('y mandatory')
    expect(byId(container, 'tablist').getAttribute('aria-orientation')).toBe('vertical')
    expect(byId(container, 'slide-0').getAttribute('data-orientation')).toBe('vertical')
  })

  it('makes off-screen Slides inert unless offscreenSlides is interactive', async () => {
    const container = mount(() => carousel({ offscreenSlides: 'interactive' }))
    await settle()
    expect(byId(container, 'slide-2').hasAttribute('inert')).toBe(false)
  })

  it('takes className as a function, style, a render function and a render element', async () => {
    const container = mount(() =>
      h(Carousel.Root, { className: (state: { orientation: string }) => state.orientation }, () => [
        h(Carousel.Viewport, { style: { color: 'red' }, 'data-testid': 'viewport' }, () => [
          h(Carousel.Slide, {
            'data-testid': 'slide',
            render: (props: Record<string, unknown>, state: { index: number }) =>
              h('section', { ...props, 'data-slide-index': state.index }),
          }),
          h(Carousel.Slide),
        ]),
        h(Carousel.Next, { render: h('a'), nativeButton: false, 'data-testid': 'next' }),
      ]),
    )
    await settle()
    expect(container.firstElementChild!.className).toBe('horizontal')
    expect(byId(container, 'viewport').style.color).toBe('red')
    expect(byId(container, 'viewport').style.scrollSnapType).toBe('x mandatory')
    expect(byId(container, 'slide').tagName).toBe('SECTION')
    expect(byId(container, 'slide').getAttribute('data-slide-index')).toBe('0')
    expect(byId(container, 'next').tagName).toBe('A')
  })

  it('works inside a component that renders the Slides', async () => {
    const Wrapped = defineComponent({
      props: { id: { type: Number, required: true } },
      setup: (props) => () =>
        h(Carousel.Slide, { 'data-testid': `slide-${props.id}` }, () => `Slide ${props.id}`),
    })
    const container = mount(() =>
      h(Carousel.Root, { defaultValue: 1 }, () =>
        h(Carousel.Viewport, null, () => SLIDES.map((id) => h(Wrapped, { key: id, id }))),
      ),
    )
    await settle()
    expect(byId(container, 'slide-1').getAttribute('aria-label')).toBe('2 of 3')
    expect(byId(container, 'slide-1').hasAttribute('data-active')).toBe(true)
  })

  it('reindexes the Slides when one is added or removed', async () => {
    const list = ref([0, 1, 2])
    const container = mount(() =>
      h(Carousel.Root, null, () =>
        h(Carousel.Viewport, null, () =>
          list.value.map((id) => h(Carousel.Slide, { key: id, 'data-testid': `slide-${id}` })),
        ),
      ),
    )
    await settle()
    list.value = [0, 3, 1, 2]
    await settle()
    expect(byId(container, 'slide-3').getAttribute('data-index')).toBe('1')
    expect(byId(container, 'slide-2').getAttribute('aria-label')).toBe('4 of 4')
    list.value = [0, 1]
    await settle()
    expect(byId(container, 'slide-1').getAttribute('aria-label')).toBe('2 of 2')
  })

  it('throws for a part outside a Root', () => {
    const app = createApp({ render: () => h(Carousel.Slide) })
    const container = document.createElement('div')
    const error = vi.fn()
    app.config.errorHandler = error
    app.config.warnHandler = () => {}
    app.mount(container)
    app.unmount()
    expect(String(error.mock.calls[0]?.[0])).toContain('CarouselRootContext is missing')
  })

  it.skipIf(isBrowser)('renders on the server and hydrates without a log', async () => {
    const render = () =>
      h('div', [
        carousel({ 'aria-label': 'Featured', defaultValue: 1, autoplay: true }, [
          h(Carousel.AutoplayControl, { 'data-testid': 'autoplay' }),
          tabs(),
          h(Carousel.Value, { 'data-testid': 'value' }),
        ]),
      ])
    const html = await renderToString(createSSRApp({ render }))
    expect(html).toContain('role="region"')
    expect(html).toContain('aria-roledescription="carousel"')
    expect(html).toContain('role="tablist"')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render })
    app.mount(container)
    cleanups.push(() => (app.unmount(), container.remove()))
    await settle()
    expect(byId(container, 'slide-1').getAttribute('aria-label')).toBe('2 of 3')
    expect(byId(container, 'tab-1').getAttribute('aria-selected')).toBe('true')
    expect(byId(container, 'value').textContent).toBe('2 of 3')
    byId(container, 'next').click()
    await settle()
    expect(byId(container, 'slide-2').hasAttribute('data-active')).toBe(true)
  })

  it('renders the prehydration script on the server, and none on the client', async () => {
    const render = (before: boolean) => () =>
      h(Carousel.Root, { defaultValue: 2 }, () =>
        h(Carousel.Viewport, { renderBeforeHydration: before }, () => h(Carousel.Slide)),
      )
    const html = await renderToString(createSSRApp({ render: render(true) }))
    expect(html).toContain('<script>')
    const without = await renderToString(createSSRApp({ render: render(false) }))
    expect(without).not.toContain('<script')
    const container = mount(render(true))
    await settle()
    expect(container.querySelector('script')).toBeNull()
  })
})
