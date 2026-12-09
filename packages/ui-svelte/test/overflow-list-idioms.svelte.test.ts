import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import OverflowListAuditFixture from './fixtures/OverflowListAuditFixture.svelte'
import OverflowListOutsideFixture from './fixtures/OverflowListOutsideFixture.svelte'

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
  current: { measure(): void } | null = null
}

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 60))
  await tick()
}

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state({ ...props })
  apps.push(mount(OverflowListAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid="${id}"]`)
  return {
    container,
    get,
    root: () => get('root')!,
    indicator: () => get('indicator')!,
    hiddenOf: () => ['a', 'b', 'c', 'd'].filter((value) => get(`item-${value}`)?.hidden),
  }
}

const isBrowser = !/jsdom/.test(window.navigator.userAgent)

// The cap and priority rows assume jsdom's zero layout; in a browser the neutral suite measures.
describe.skipIf(isBrowser)('OverflowList: structure and state', () => {
  it('renders div elements, hides the Items past the cap and shows the Indicator', async () => {
    const view = await render({ root: { maxVisibleItems: 2 } })
    expect(view.root().tagName).toBe('DIV')
    expect(view.get('item-a')!.tagName).toBe('DIV')
    expect(view.indicator().tagName).toBe('DIV')
    expect(view.hiddenOf()).toEqual(['c', 'd'])
    expect(view.indicator().hidden).toBe(false)
    expect(view.indicator().getAttribute('data-hidden-count')).toBe('2')
    expect(view.root().hasAttribute('data-overflowing')).toBe(true)
    expect(view.root().getAttribute('data-orientation')).toBe('horizontal')
  })

  it('hides nothing and hides the Indicator when no cap applies', async () => {
    const view = await render({})
    expect(view.hiddenOf()).toEqual([])
    expect(view.indicator().hidden).toBe(true)
    expect(view.indicator().getAttribute('data-hidden-count')).toBe('0')
    expect(view.root().hasAttribute('data-overflowing')).toBe(false)
  })

  it('shows the Indicator with alwaysVisible while nothing is hidden', async () => {
    const view = await render({ indicator: { alwaysVisible: true } })
    expect(view.hiddenOf()).toEqual([])
    expect(view.indicator().hidden).toBe(false)
  })

  it('collapses from the start when collapseFrom is start', async () => {
    const view = await render({ root: { maxVisibleItems: 2, collapseFrom: 'start' } })
    expect(view.hiddenOf()).toEqual(['a', 'b'])
  })

  it('keeps a pinned Item visible and hides the lower priority first', async () => {
    const view = await render({ root: { maxVisibleItems: 2 }, pinned: ['d'] })
    expect(view.hiddenOf()).toEqual(['b', 'c'])
    expect(view.get('item-d')!.hasAttribute('data-pinned')).toBe(true)
    const byPriority = await render({
      root: { maxVisibleItems: 3 },
      item: {},
      values: ['a', 'b', 'c', 'd'],
    })
    expect(byPriority.hiddenOf()).toEqual(['d'])
  })

  it('writes data-orientation from the orientation prop', async () => {
    const view = await render({ root: { orientation: 'vertical' } })
    expect(view.root().getAttribute('data-orientation')).toBe('vertical')
  })
})

describe.skipIf(isBrowser)('OverflowList: callbacks and actions', () => {
  it('calls onHiddenItemsChange with the hidden Items in DOM order and the reason', async () => {
    const onHiddenItemsChange = vi.fn()
    const view = await render({ root: { maxVisibleItems: 2, onHiddenItemsChange } })
    expect(view.hiddenOf()).toEqual(['c', 'd'])
    const last = onHiddenItemsChange.mock.calls.at(-1)!
    expect(last[0].map((entry: { value: string }) => entry.value)).toEqual(['c', 'd'])
    expect(typeof last[1].reason).toBe('string')
  })

  it('sets actionsRef.current once mounted', async () => {
    const actionsRef = new ActionsRef()
    await render({ root: { actionsRef } })
    expect(typeof actionsRef.current?.measure).toBe('function')
    expect(() => actionsRef.current!.measure()).not.toThrow()
  })
})

describe.skipIf(isBrowser)('OverflowList: Indicator and HiddenItems', () => {
  it('gives the Indicator children snippet the hidden count and the label', async () => {
    const view = await render({ root: { maxVisibleItems: 2 }, indicatorSnippet: true })
    expect(view.get('more')!.textContent).toBe('+2')
    expect(view.get('more')!.getAttribute('aria-label')).toBe('More items')
  })

  it('replaces {count} in labels', async () => {
    const view = await render({
      root: { maxVisibleItems: 2, labels: { indicator: 'Show {count} hidden' } },
      indicatorSnippet: true,
    })
    expect(view.get('more')!.getAttribute('aria-label')).toBe('Show 2 hidden')
  })

  it('renders plain Indicator children', async () => {
    const view = await render({ root: { maxVisibleItems: 2 } })
    expect(view.indicator().textContent).toBe('more')
  })

  it('renders one HiddenItems entry per hidden Item with value and index', async () => {
    const view = await render({ root: { maxVisibleItems: 2 }, hiddenItems: true })
    const entries = [...view.get('hidden-list')!.querySelectorAll('li')]
    expect(entries.map((li) => [li.textContent, li.getAttribute('data-index')])).toEqual([
      ['c', '2'],
      ['d', '3'],
    ])
  })
})

describe.skipIf(isBrowser)('OverflowList: Svelte idioms', () => {
  it('binds ref on the Root, an Item and the Indicator', async () => {
    const refs: Record<string, any> = {}
    const view = await render({ record: (name: string, value: unknown) => (refs[name] = value) })
    expect(refs.refs.root).toBe(view.root())
    expect(refs.refs.indicator).toBe(view.indicator())
    expect(refs.refs.item).toBe(view.get('item-d'))
  })

  it('passes class and style as values and as functions of the state', async () => {
    const view = await render({
      root: {
        maxVisibleItems: 2,
        class: (state: { hiddenCount: number }) => `count-${state.hiddenCount}`,
        style: (state: { overflowing: boolean }) => `--o: ${state.overflowing ? 1 : 0}`,
      },
      item: { class: 'plain', style: { color: 'red' } },
    })
    expect(view.root().className).toBe('count-2')
    expect(view.root().style.getPropertyValue('--o')).toBe('1')
    expect(view.get('item-a')!.className).toBe('plain')
    expect(view.get('item-a')!.style.color).toBe('red')
  })

  it('renders the Root and an Item through a render snippet with props and state', async () => {
    const view = await render({
      root: { maxVisibleItems: 2 },
      renderRoot: true,
      renderItem: true,
    })
    expect(view.root().tagName).toBe('SECTION')
    expect(view.root().getAttribute('data-rendered-count')).toBe('2')
    expect(view.root().getAttribute('data-rendered-orientation')).toBe('horizontal')
    expect(view.get('item-a')!.tagName).toBe('SPAN')
    expect(view.get('item-a')!.getAttribute('data-rendered-hidden')).toBe('false')
    expect(view.get('item-a')!.hasAttribute('data-pinned')).toBe(false)
    expect(view.get('item-a')!.textContent).toBe('a')
  })

  it('passes attributes and handlers through to the elements', async () => {
    const onclick = vi.fn()
    const view = await render({
      root: { id: 'row', 'aria-label': 'Tags', 'data-x': '1', onclick },
      item: { title: 't' },
    })
    expect(view.root().id).toBe('row')
    expect(view.root().getAttribute('aria-label')).toBe('Tags')
    expect(view.root().getAttribute('data-x')).toBe('1')
    expect(view.get('item-b')!.title).toBe('t')
    view.root().click()
    expect(onclick).toHaveBeenCalledTimes(1)
  })

  it('runs an attachment on an Item', async () => {
    const attached: HTMLElement[] = []
    const view = await render({ attachItem: (node: HTMLElement) => void attached.push(node) })
    expect(attached).toEqual([view.get('item-a')])
  })

  it('throws a named error for an Item outside a Root', () => {
    const container = document.createElement('div')
    document.body.append(container)
    expect(() => mount(OverflowListOutsideFixture, { target: container })).toThrow(
      /OverflowListRootContext is missing/,
    )
    errors.splice(0)
  })
})
