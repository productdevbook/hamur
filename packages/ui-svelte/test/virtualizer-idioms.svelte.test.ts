import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'
import VirtualizerAuditFixture from './fixtures/VirtualizerAuditFixture.svelte'

const isBrowser = !/jsdom/.test(window.navigator.userAgent)

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => void errors.push(args))
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  resetLogOnce()
  expect(errors.splice(0)).toEqual([])
})

class Ref<T> {
  current: T | null = null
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
  const seen: Record<string, any> = {}
  const current = $state({
    record: (name: string, value: unknown) => (seen[name] = value),
    ...props,
  })
  apps.push(mount(VirtualizerAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const root = () => container.querySelector<HTMLElement>('[data-testid="virtualizer"]')!
  return {
    container,
    seen,
    root,
    items: () => [...container.querySelectorAll<HTMLElement>('[data-testid="item"]')],
    texts: () =>
      [...container.querySelectorAll('[data-testid="item"]')].map((el) => el.textContent),
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
  }
}

describe('Virtualizer: structure', () => {
  it('renders the Root with the layout styles, its attributes and the first rows', async () => {
    const view = await render({ props: { 'data-extra': 'x', id: 'list' } })
    const root = view.root()
    expect(root.tagName).toBe('DIV')
    expect(root.id).toBe('list')
    expect(root.getAttribute('aria-label')).toBe('Items')
    expect(root.getAttribute('data-extra')).toBe('x')
    expect(root.getAttribute('data-orientation')).toBe('vertical')
    expect(root.hasAttribute('data-empty')).toBe(false)
    expect(root.style.getPropertyValue('--total-size')).toBe('800px')
    expect(root.style.position).toBe('relative')
    expect(view.items().length).toBeGreaterThan(0)
    expect(view.texts()[0]).toBe('Item 0')
    expect(view.items().length).toBeLessThanOrEqual(40)
  })

  it('wraps each row in a presentation element with its index and gives the template the item props', async () => {
    const view = await render()
    const item = view.items()[2]
    const row = item.parentElement!
    expect(row.getAttribute('role')).toBe('presentation')
    expect(row.getAttribute('data-index')).toBe('2')
    expect(item.getAttribute('data-index')).toBe('2')
    expect(item.getAttribute('aria-posinset')).toBe('3')
    expect(item.getAttribute('aria-setsize')).toBe('40')
  })

  it('places the spacer and the window as presentation elements around the rows', async () => {
    const view = await render()
    const root = view.root()
    const presentation = [...root.children].filter(
      (el) => el.getAttribute('role') === 'presentation',
    )
    expect(presentation.length).toBeGreaterThanOrEqual(2)
    expect(presentation[0].querySelector('[data-testid="item"]')).toBeNull()
    expect(presentation.at(-1)!.querySelector('[data-testid="item"]')).not.toBeNull()
  })

  it('renders every row in flow with enabled false', async () => {
    const view = await render({ props: { enabled: false } })
    expect(view.items()).toHaveLength(40)
    expect(view.root().style.position).toBe('')
    expect(view.root().style.getPropertyValue('--total-size')).toBe('800px')
  })

  it('renders an empty collection with data-empty', async () => {
    const view = await render({ count: 0 })
    expect(view.root().hasAttribute('data-empty')).toBe(true)
    expect(view.items()).toHaveLength(0)
  })

  it('renders the first initialItemCount rows before any layout exists', async () => {
    const view = await render({ count: 100, props: { initialItemCount: 4, itemHeight: undefined } })
    expect(view.items().length).toBeGreaterThanOrEqual(4)
    expect(view.items().length).toBeLessThan(100)
  })

  it('writes the horizontal orientation', async () => {
    const view = await render({
      props: { orientation: 'horizontal', itemHeight: undefined, itemWidth: 50 },
    })
    expect(view.root().getAttribute('data-orientation')).toBe('horizontal')
    expect(view.root().style.getPropertyValue('--total-size')).toBe('2000px')
  })

  it('renders rows of columns items in the grid layout', async () => {
    const view = await render({ props: { layout: 'grid', columns: 3 } })
    const row = view.items()[0].parentElement!
    expect(row.querySelectorAll('[data-testid="item"]')).toHaveLength(3)
    expect(view.items()[3].parentElement).not.toBe(row)
    expect(view.root().style.getPropertyValue('--total-size')).toBe('280px')
  })

  it('renders the trailing content after the rows', async () => {
    const view = await render({ withTrailing: true, props: { enabled: false } })
    const trailing = view.container.querySelector('[data-testid="trailing"]')!
    expect(trailing.textContent).toBe('More')
    expect(trailing.parentElement!.getAttribute('role')).toBe('presentation')
    expect(trailing.compareDocumentPosition(view.items().at(-1)!)).toBe(
      Node.DOCUMENT_POSITION_PRECEDING,
    )
  })
})

describe('Virtualizer: table layout', () => {
  it('renders a tbody with the rows as table rows and a padding row before and after', async () => {
    const view = await render({ variant: 'table' })
    const root = view.root()
    expect(root.tagName).toBe('TBODY')
    expect(root.querySelector('[data-testid="item"]')!.tagName).toBe('TR')
    const before = root.previousElementSibling!
    const after = root.nextElementSibling!
    expect(before.tagName).toBe('TBODY')
    expect(after.tagName).toBe('TBODY')
    for (const padding of [before, after]) {
      expect(padding.children).toHaveLength(1)
      expect(padding.children[0].tagName).toBe('TR')
      expect(padding.children[0].getAttribute('aria-hidden')).toBe('true')
    }
    const row = view.items()[1]
    expect(row.getAttribute('data-index')).toBe('1')
    expect(row.getAttribute('aria-rowindex')).toBe('2')
    expect(row.parentElement).toBe(root)
  })

  it('renders the trailing row in the table body and no padding without windowing', async () => {
    const view = await render({ variant: 'table', withTrailing: true, props: { enabled: false } })
    const root = view.root()
    expect(root.lastElementChild!.getAttribute('data-testid')).toBe('trailing')
    expect(root.previousElementSibling).toBeNull()
    expect(root.nextElementSibling).toBeNull()
  })
})

describe('Virtualizer: groups', () => {
  it('wraps each group and names it by its header', async () => {
    const view = await render({ variant: 'grouped', props: { enabled: false } })
    const groups = [...view.container.querySelectorAll('[role="group"]')]
    expect(groups).toHaveLength(4)
    const header = view.container.querySelector<HTMLElement>('[data-testid="header-1"]')!
    expect(header.id).not.toBe('')
    expect(header.getAttribute('aria-hidden')).toBe('true')
    expect(groups[1].getAttribute('aria-labelledby')).toBe(header.id)
    expect(groups[1].firstElementChild).toBe(header)
    expect(groups[1].querySelectorAll('[data-testid="item"]')).toHaveLength(10)
    expect(view.texts()[10]).toBe('Item 10')
  })

  it('leaves a group unnamed without a header', async () => {
    const view = await render({
      variant: 'grouped',
      withGroupHeader: false,
      props: { enabled: false },
    })
    const group = view.container.querySelector('[role="group"]')!
    expect(group.hasAttribute('aria-labelledby')).toBe(false)
  })
})

describe('Virtualizer: actions and Svelte idioms', () => {
  it('exposes the actions as component methods', async () => {
    const view = await render({ props: { itemHeight: 20 } })
    const { instance } = view.seen.refs
    expect(typeof instance.scrollToIndex).toBe('function')
    expect(instance.getItemMetrics(3)).toMatchObject({ size: 20, offset: 60 })
    expect(instance.getItemMetrics(100)).toBeNull()
    expect(instance.getIndexAtOffset(65)).toBe(3)
    expect(() => instance.remeasure()).not.toThrow()
    expect(instance.getSnapshot()).toHaveProperty('sizes')
  })

  it('assigns actionsRef and clears it on unmount', async () => {
    const actionsRef = new Ref<any>()
    await render({ props: { actionsRef } })
    expect(Object.keys(actionsRef.current).sort()).toEqual([
      'getIndexAtOffset',
      'getItemMetrics',
      'getSnapshot',
      'remeasure',
      'scrollToIndex',
    ])
    for (const app of apps.splice(0)) unmount(app)
    expect(actionsRef.current).toBeNull()
  })

  it('binds ref to the Root element', async () => {
    const view = await render()
    expect(view.seen.refs.element).toBe(view.root())
  })

  it('passes class and style through and resolves class and style functions with the state', async () => {
    const view = await render({
      props: {
        class: (state: any) => `size-${state.totalSize}`,
        style: (state: any) => (state.empty ? '' : 'height: 200px; color: red'),
      },
    })
    expect(view.root().className).toBe('size-800')
    expect(view.root().style.color).toBe('red')
    expect(view.root().style.getPropertyValue('--total-size')).toBe('800px')
  })

  it('renders the Root through the render snippet with its props and state', async () => {
    const view = await render({ renderPart: true })
    const root = view.root()
    expect(root.tagName).toBe('SECTION')
    expect(root.getAttribute('data-rendered')).toBe('false-vertical')
    expect(root.getAttribute('data-orientation')).toBe('vertical')
    expect(view.items().length).toBeGreaterThan(0)
  })

  it('follows a new collection and a new row height', async () => {
    const view = await render({ count: 10, props: { enabled: false } })
    expect(view.items()).toHaveLength(10)
    await view.update({ count: 12 })
    expect(view.items()).toHaveLength(12)
    await view.update({ count: 0 })
    expect(view.root().hasAttribute('data-empty')).toBe(true)
  })
})

describe.skipIf(!isBrowser)('Virtualizer: windowing in a browser', () => {
  it('renders only the rows near the top and the rows near the scroll position after a scroll', async () => {
    const onRangeChange = vi.fn()
    const view = await render({ count: 1000, props: { onRangeChange } })
    const root = view.root()
    expect(view.items().length).toBeLessThan(60)
    expect(view.texts()[0]).toBe('Item 0')
    root.scrollTop = 4000
    await settle()
    const texts = view.texts()
    expect(texts[0]).not.toBe('Item 0')
    expect(texts).toContain('Item 200')
    expect(onRangeChange).toHaveBeenCalled()
  })

  it('scrolls an index into view through the method and the active index', async () => {
    const view = await render({ count: 500 })
    view.seen.refs.instance.scrollToIndex(300)
    await settle()
    expect(view.texts()).toContain('Item 300')
    await view.update({ props: { activeIndex: 10 } })
    expect(view.texts()).toContain('Item 10')
  })

  it('keeps the kept rows mounted outside the window', async () => {
    const view = await render({ count: 500, props: { keepMounted: [400] } })
    expect(view.texts()).toContain('Item 400')
  })
})

describe('Virtualizer: development warnings', () => {
  it('warns about object items without getItemKey', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const objects = $state({ variant: 'list', count: 3, props: { items: [{ id: 1 }, { id: 2 }] } })
    apps.push(mount(VirtualizerAuditFixture, { target: container, props: objects }))
    flushSync()
    await settle()
    expect(errors.splice(0).map((args) => String(args[0]))).toEqual([
      expect.stringContaining('getItemKey'),
    ])
  })

  it('warns once about a width on a vertical list', async () => {
    await render({ props: { itemWidth: 50 } })
    expect(errors.splice(0).map((args) => String(args[0]))).toHaveLength(1)
  })
})
