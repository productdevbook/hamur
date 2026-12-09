import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CarouselAuditFixture from './fixtures/CarouselAuditFixture.svelte'
import CarouselOutsideFixture from './fixtures/CarouselOutsideFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => void errors.push(args))
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  expect(errors.splice(0)).toEqual([])
})

class ActionsRef {
  current: Record<string, (...args: any[]) => void> | null = null
}

const isBrowser = !/jsdom/.test(window.navigator.userAgent)

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await tick()
}

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state({ ...props })
  apps.push(mount(CarouselAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid="${id}"]`)
  return {
    container,
    get,
    root: () => get('root')!,
    viewport: () => get('viewport')!,
    slide: (index: number) => get(`slide-${index}`)!,
    previous: () => get('previous')!,
    next: () => get('next')!,
    activeSlides: () =>
      [0, 1, 2, 3].filter((index) => get(`slide-${index}`)?.hasAttribute('data-active')),
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
    async click(id: string) {
      get(id)!.click()
      await settle()
    },
  }
}

describe.skipIf(isBrowser)('Carousel: structure', () => {
  it('renders the Root as a named region and the Viewport as the live region', async () => {
    const view = await render()
    expect(view.root().tagName).toBe('DIV')
    expect(view.root().getAttribute('role')).toBe('region')
    expect(view.root().getAttribute('aria-roledescription')).toBe('carousel')
    expect(view.root().getAttribute('aria-label')).toBe('Gallery')
    expect(view.root().getAttribute('data-orientation')).toBe('horizontal')
    expect(view.viewport().tagName).toBe('DIV')
    expect(view.viewport().getAttribute('aria-live')).toBe('polite')
    expect(view.viewport().getAttribute('data-orientation')).toBe('horizontal')
  })

  it('names each Slide "N of M" as a group while there is no TabList', async () => {
    const view = await render()
    expect(view.slide(0).getAttribute('role')).toBe('group')
    expect(view.slide(0).getAttribute('aria-roledescription')).toBe('slide')
    expect(view.slide(0).getAttribute('aria-label')).toBe('1 of 4')
    expect(view.slide(3).getAttribute('aria-label')).toBe('4 of 4')
    expect(view.slide(2).getAttribute('data-index')).toBe('2')
    expect(view.slide(0).id).toMatch(/^base-ui-/)
  })

  it('marks the current Slide active and writes data-orientation', async () => {
    const view = await render({ root: { defaultValue: 2, orientation: 'vertical' } })
    expect(view.activeSlides()).toEqual([2])
    expect(view.slide(2).getAttribute('data-orientation')).toBe('vertical')
    expect(view.root().getAttribute('data-orientation')).toBe('vertical')
  })

  it('writes the Value text and gives a Value snippet the value, the page and the page count', async () => {
    const view = await render({ root: { defaultValue: 1 } })
    expect(view.get('value')!.tagName).toBe('SPAN')
    expect(view.get('value')!.textContent).toBe('2 of 4')
    const custom = await render({ root: { defaultValue: 1 }, valueSnippet: true })
    expect(custom.get('value-text')!.textContent).toBe('1/1/4')
  })

  it('replaces the labels the author gives', async () => {
    const view = await render({
      root: { labels: { value: 'Page {page}/{pageCount}', root: 'gallery' } },
    })
    expect(view.get('value')!.textContent).toBe('Page 1/4')
    expect(view.root().getAttribute('aria-roledescription')).toBe('gallery')
  })

  it('makes the Slides tab panels and renders a Tab per page with a TabList', async () => {
    const view = await render({ tabs: true })
    expect(view.get('tablist')!.getAttribute('role')).toBe('tablist')
    expect(view.slide(0).getAttribute('role')).toBe('tabpanel')
    expect(view.slide(0).hasAttribute('aria-roledescription')).toBe(false)
    const tabs = [0, 1, 2, 3].map((page) => view.get(`tab-${page}`)!)
    expect(tabs.map((tab) => tab.getAttribute('role'))).toEqual(['tab', 'tab', 'tab', 'tab'])
    expect(tabs.map((tab) => tab.getAttribute('aria-selected'))).toEqual([
      'true',
      'false',
      'false',
      'false',
    ])
    expect(tabs.map((tab) => tab.tabIndex)).toEqual([0, -1, -1, -1])
    expect(tabs[1].getAttribute('aria-controls')).toBe(view.slide(1).id)
    expect(tabs[0].getAttribute('aria-label')).toBe('Slide 1')
  })

  it('names a Tab by its children and passes the page and the state to its attributes', async () => {
    const view = await render({ tabs: true, tabText: true })
    expect(view.get('tab-1')!.textContent?.trim()).toBe('Page 2')
    expect(view.get('tab-1')!.hasAttribute('aria-label')).toBe(false)
    expect(view.get('tab-1')!.getAttribute('data-index')).toBe('1')
    expect(view.get('tab-0')!.hasAttribute('data-active')).toBe(true)
  })

  it('renders the AutoplayControl only with autoplay', async () => {
    const without = await render()
    expect(without.get('autoplay')).toBeNull()
    const view = await render({ autoplay: true })
    expect(view.get('autoplay')!.tagName).toBe('BUTTON')
    expect(view.get('autoplay')!.getAttribute('aria-controls')).toBe(view.viewport().id)
    expect(view.get('autoplay')!.hasAttribute('data-playing')).toBe(true)
  })

  it('points Previous and Next at the Viewport', async () => {
    const view = await render()
    expect(view.viewport().id).not.toBe('')
    expect(view.previous().getAttribute('aria-controls')).toBe(view.viewport().id)
    expect(view.next().getAttribute('aria-controls')).toBe(view.viewport().id)
    const own = await render({ viewport: { id: 'port' } })
    expect(own.viewport().id).toBe('port')
    expect(own.next().getAttribute('aria-controls')).toBe('port')
  })
})

describe.skipIf(isBrowser)('Carousel: value', () => {
  it('goes to the next slide and calls onValueChange with the reason and the page', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange } })
    expect(view.activeSlides()).toEqual([0])
    await view.click('next')
    expect(view.activeSlides()).toEqual([1])
    expect(onValueChange).toHaveBeenCalledTimes(1)
    const [value, details] = onValueChange.mock.calls[0]
    expect(value).toBe(1)
    expect(details.reason).toBe('next-press')
    expect(details.page).toBe(1)
    expect(details.pageCount).toBe(4)
    await view.click('previous')
    expect(view.activeSlides()).toEqual([0])
    expect(onValueChange.mock.calls[1][1].reason).toBe('previous-press')
  })

  it('keeps a controlled value until the app changes it', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { value: 0, onValueChange } })
    await view.click('next')
    expect(onValueChange).toHaveBeenCalledWith(1, expect.anything())
    expect(view.activeSlides()).toEqual([0])
    await view.update({ root: { value: 3, onValueChange } })
    expect(view.activeSlides()).toEqual([3])
    expect(view.get('value')!.textContent).toBe('4 of 4')
  })

  it('keeps the value when onValueChange cancels the change', async () => {
    const view = await render({
      root: { onValueChange: (_: number, details: { cancel(): void }) => details.cancel() },
    })
    await view.click('next')
    expect(view.activeSlides()).toEqual([0])
  })

  it('disables Previous at the first slide and Next at the last, until loop', async () => {
    const view = await render()
    expect(view.previous().getAttribute('aria-disabled')).toBe('true')
    expect(view.previous().hasAttribute('data-disabled')).toBe(true)
    expect(view.next().hasAttribute('data-disabled')).toBe(false)
    const last = await render({ root: { defaultValue: 3 } })
    expect(last.next().getAttribute('aria-disabled')).toBe('true')
    expect(last.previous().hasAttribute('data-disabled')).toBe(false)
    const looped = await render({ root: { defaultValue: 3, loop: true } })
    expect(looped.next().hasAttribute('data-disabled')).toBe(false)
    await looped.click('next')
    expect(looped.activeSlides()).toEqual([0])
  })

  it('keeps Previous and Next focusable while disabled unless focusableWhenDisabled is false', async () => {
    const view = await render({ previous: { focusableWhenDisabled: false } })
    expect(view.previous().hasAttribute('disabled')).toBe(true)
    expect(view.previous().hasAttribute('aria-disabled')).toBe(false)
    expect(view.next().hasAttribute('disabled')).toBe(false)
  })

  it('ignores a press on a disabled control, as a disabled prop does', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange }, next: { disabled: true } })
    expect(view.next().getAttribute('aria-disabled')).toBe('true')
    await view.click('next')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('selects a page with its Tab and reports item-press', async () => {
    const onValueChange = vi.fn()
    const view = await render({ tabs: true, root: { onValueChange } })
    await view.click('tab-2')
    expect(view.activeSlides()).toEqual([2])
    expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
    expect(view.get('tab-2')!.getAttribute('aria-selected')).toBe('true')
    expect(view.get('tab-2')!.tabIndex).toBe(0)
    expect(view.get('tab-0')!.tabIndex).toBe(-1)
  })

  it('does not select a disabled Tab', async () => {
    const onValueChange = vi.fn()
    const view = await render({ tabs: true, root: { onValueChange }, tab: { disabled: true } })
    expect(view.get('tab-0')!.hasAttribute('data-disabled')).toBe(true)
    expect(view.get('tab-0')!.getAttribute('aria-disabled')).toBe('true')
    await view.click('tab-0')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('moves focus and selects the page with the arrow keys in the TabList', async () => {
    const onValueChange = vi.fn()
    const view = await render({ tabs: true, root: { onValueChange } })
    const first = view.get('tab-0')!
    first.focus()
    await settle()
    first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await settle()
    expect(document.activeElement).toBe(view.get('tab-1'))
    expect(view.activeSlides()).toEqual([1])
    expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
  })

  it('moves focus without selecting with activateOnFocus off', async () => {
    const view = await render({ tabs: true, tabList: { activateOnFocus: false } })
    const first = view.get('tab-0')!
    first.focus()
    await settle()
    first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await settle()
    expect(document.activeElement).toBe(view.get('tab-1'))
    expect(view.activeSlides()).toEqual([0])
    expect(view.get('tab-1')!.tabIndex).toBe(0)
  })
})

describe.skipIf(isBrowser)('Carousel: rotation and actions', () => {
  it('toggles the rotation with the AutoplayControl and reports autoplay-press', async () => {
    const onPlayingChange = vi.fn()
    const view = await render({
      autoplay: true,
      root: { onPlayingChange, autoplayInterval: 600000 },
    })
    expect(view.get('autoplay')!.getAttribute('aria-label')).toBe('Stop automatic slide show')
    await view.click('autoplay')
    expect(onPlayingChange).toHaveBeenCalledTimes(1)
    expect(onPlayingChange.mock.calls[0][0]).toBe(false)
    expect(onPlayingChange.mock.calls[0][1].reason).toBe('autoplay-press')
    expect(view.get('autoplay')!.hasAttribute('data-playing')).toBe(false)
    expect(view.root().hasAttribute('data-playing')).toBe(false)
    expect(view.get('autoplay')!.getAttribute('aria-label')).toBe('Start automatic slide show')
  })

  it('keeps a controlled playing value and writes data-playing from it', async () => {
    const view = await render({
      autoplay: true,
      root: { playing: false, autoplayInterval: 600000 },
    })
    expect(view.root().hasAttribute('data-playing')).toBe(false)
    await view.click('autoplay')
    expect(view.root().hasAttribute('data-playing')).toBe(false)
    await view.update({ root: { playing: true, autoplayInterval: 600000 } })
    expect(view.root().hasAttribute('data-playing')).toBe(true)
  })

  it('sets actionsRef.current with scrollTo, next, previous, play and stop', async () => {
    const actionsRef = new ActionsRef()
    const onValueChange = vi.fn()
    const view = await render({ root: { actionsRef, onValueChange } })
    expect(new Set(Object.keys(actionsRef.current!))).toEqual(
      new Set(['next', 'play', 'previous', 'scrollTo', 'stop']),
    )
    actionsRef.current!.scrollTo(2)
    await settle()
    expect(view.activeSlides()).toEqual([2])
    expect(onValueChange.mock.calls[0][1].reason).toBe('imperative-action')
    actionsRef.current!.previous()
    await settle()
    expect(view.activeSlides()).toEqual([1])
  })

  it('goes back to the first slide when the slides it showed are removed', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { defaultValue: 3, onValueChange } })
    expect(view.activeSlides()).toEqual([3])
    await view.update({ count: 2 })
    expect(view.get('value')!.textContent).toBe('2 of 2')
    expect(onValueChange.mock.calls.at(-1)![0]).toBe(1)
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('missing')
  })
})

describe.skipIf(isBrowser)('Carousel: Svelte idioms', () => {
  it('binds ref on every part', async () => {
    const refs: Record<string, any> = {}
    const view = await render({
      autoplay: true,
      tabs: true,
      record: (name: string, value: unknown) => (refs[name] = value),
    })
    expect(refs.refs.root).toBe(view.root())
    expect(refs.refs.viewport).toBe(view.viewport())
    expect(refs.refs.slide).toBe(view.slide(0))
    expect(refs.refs.previous).toBe(view.previous())
    expect(refs.refs.next).toBe(view.next())
    expect(refs.refs.autoplay).toBe(view.get('autoplay'))
    expect(refs.refs.tabList).toBe(view.get('tablist'))
    expect(refs.refs.tab).toBe(view.get('tab-0'))
    expect(refs.refs.value).toBe(view.get('value'))
  })

  it('passes class and style as values and as functions of the state', async () => {
    const view = await render({
      root: {
        class: (state: { orientation: string }) => `is-${state.orientation}`,
        style: (state: { atStart: boolean }) => `--s: ${state.atStart ? 1 : 0}`,
      },
      slide: {
        class: (state: { active: boolean }) => (state.active ? 'on' : 'off'),
        style: { color: 'red' },
      },
      next: { class: 'plain' },
    })
    expect(view.root().className).toBe('is-horizontal')
    expect(view.slide(0).className).toBe('on')
    expect(view.slide(1).className).toBe('')
    expect(view.slide(0).style.color).toBe('red')
    expect(view.next().className).toBe('plain')
    await view.click('next')
    expect(view.slide(0).className).toBe('off')
  })

  it('renders the Root and a Slide through render snippets with props and state', async () => {
    const view = await render({ renderRoot: true, renderSlide: true })
    expect(view.root().tagName).toBe('SECTION')
    expect(view.root().getAttribute('data-rendered-orientation')).toBe('horizontal')
    expect(view.root().getAttribute('role')).toBe('region')
    expect(view.slide(0).tagName).toBe('ARTICLE')
    expect(view.slide(0).getAttribute('data-rendered-index')).toBe('0')
    expect(view.slide(0).getAttribute('data-rendered-active')).toBe('true')
    expect(view.slide(0).textContent).toBe('Slide 0')
    await view.click('next')
    expect(view.slide(0).getAttribute('data-rendered-active')).toBe('false')
  })

  it('passes attributes and handlers through to the elements', async () => {
    const onclick = vi.fn()
    const view = await render({
      root: { id: 'gallery', 'aria-label': 'Photos', 'data-x': '1' },
      slide: { title: 't' },
      next: { onclick },
    })
    expect(view.root().id).toBe('gallery')
    expect(view.root().getAttribute('aria-label')).toBe('Photos')
    expect(view.root().getAttribute('data-x')).toBe('1')
    expect(view.slide(0).title).toBe('t')
    await view.click('next')
    expect(onclick).toHaveBeenCalledTimes(1)
    expect(view.activeSlides()).toEqual([1])
  })

  it('lets the author name a Slide', async () => {
    const view = await render({ slide: { 'aria-label': 'Cover' } })
    expect(view.slide(0).getAttribute('aria-label')).toBe('Cover')
    expect(view.slide(1).getAttribute('aria-label')).toBe('2 of 4')
  })

  it('runs an attachment on a Slide', async () => {
    const attached: HTMLElement[] = []
    const view = await render({ attachSlide: (node: HTMLElement) => void attached.push(node) })
    expect(attached).toEqual([view.slide(0)])
  })

  it('throws a named error for a Slide outside a Root', () => {
    const container = document.createElement('div')
    document.body.append(container)
    expect(() => mount(CarouselOutsideFixture, { target: container })).toThrow(
      /CarouselRootContext is missing/,
    )
    errors.splice(0)
  })

  it('warns once for a Root with no name', async () => {
    const view = await render({ root: { 'aria-label': undefined } })
    expect(view.root().hasAttribute('aria-label')).toBe(false)
    expect(errors.splice(0).length).toBeGreaterThan(0)
  })
})
