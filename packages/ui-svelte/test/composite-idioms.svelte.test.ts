import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CompositeAuditFixture from './fixtures/CompositeAuditFixture.svelte'
import CompositeOutsideFixture from './fixtures/CompositeOutsideFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => void errors.push(args))
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  expect(errors.splice(0)).toEqual([])
})

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await tick()
}

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state<Record<string, any>>({ ...props })
  apps.push(mount(CompositeAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
  return {
    container,
    get,
    root: () => get('root'),
    stops: () =>
      [...container.querySelectorAll<HTMLElement>('[data-testid]')]
        .filter((element) => element.getAttribute('tabindex') === '0')
        .map((element) => element.dataset.testid),
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
    async key(id: string, key: string, init: KeyboardEventInit = {}) {
      get(id).focus()
      get(id).dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
      )
      await settle()
    },
  }
}

const focused = () => (document.activeElement as HTMLElement | null)?.dataset.testid

describe('Composite: structure', () => {
  it('renders a div Root with an orientation and one tab stop', async () => {
    const view = await render()
    expect(view.root().tagName).toBe('DIV')
    expect(view.root().getAttribute('data-orientation')).toBe('both')
    expect(view.root().getAttribute('role')).toBe('toolbar')
    expect(view.stops()).toEqual(['bold'])
    expect(view.get('italic').getAttribute('tabindex')).toBe('-1')
  })

  it('writes the state attributes of an Item', async () => {
    const view = await render()
    const bold = view.get('bold')
    expect(bold.getAttribute('data-orientation')).toBe('both')
    expect(bold.hasAttribute('data-disabled')).toBe(false)
    expect(bold.getAttribute('data-focusable')).toBe('')
    expect(bold.hasAttribute('aria-disabled')).toBe(false)
    const underline = view.get('underline')
    expect(underline.getAttribute('aria-disabled')).toBe('true')
    expect(underline.hasAttribute('data-disabled')).toBe(true)
    expect(underline.getAttribute('tabindex')).toBe('-1')
    expect(view.get('strike').hasAttribute('data-focusable')).toBe(false)
  })

  it('puts the tab stop on defaultHighlightedIndex', async () => {
    const view = await render({ root: { defaultHighlightedIndex: 1 } })
    expect(view.stops()).toEqual(['italic'])
  })

  it('writes the orientation on the Root and the Items', async () => {
    const view = await render({ root: { orientation: 'vertical' } })
    expect(view.root().getAttribute('data-orientation')).toBe('vertical')
    expect(view.get('italic').getAttribute('data-orientation')).toBe('vertical')
  })
})

describe('Composite: keys', () => {
  it('moves focus and the tab stop with the arrow keys, over a disabled Item that stays focusable', async () => {
    const view = await render()
    await view.key('bold', 'ArrowRight')
    expect(focused()).toBe('italic')
    expect(view.stops()).toEqual(['italic'])
    await view.key('italic', 'ArrowRight')
    expect(focused()).toBe('underline')
  })

  it('skips an Item that is not focusable when disabled and wraps', async () => {
    const view = await render()
    await view.key('underline', 'ArrowRight')
    expect(focused()).toBe('bold')
    await view.key('bold', 'ArrowLeft')
    expect(focused()).toBe('underline')
  })

  it('stops at the ends without loopFocus', async () => {
    const view = await render({ root: { loopFocus: false } })
    await view.key('bold', 'ArrowLeft')
    expect(focused()).toBe('bold')
  })

  it('answers only the keys of the orientation', async () => {
    const view = await render({ root: { orientation: 'horizontal' } })
    await view.key('bold', 'ArrowDown')
    expect(focused()).toBe('bold')
    await view.key('bold', 'ArrowRight')
    expect(focused()).toBe('italic')
  })

  it('moves to the first and last Item with Home and End when enabled', async () => {
    const view = await render({ root: { enableHomeAndEndKeys: true } })
    await view.key('bold', 'End')
    expect(focused()).toBe('underline')
    await view.key('underline', 'Home')
    expect(focused()).toBe('bold')
  })

  it('leaves Home and End alone by default', async () => {
    const view = await render()
    await view.key('bold', 'End')
    expect(focused()).toBe('bold')
  })

  it('moves by the column count in a grid', async () => {
    const view = await render({
      root: { cols: 2 },
      items: [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }],
    })
    await view.key('a', 'ArrowDown')
    expect(focused()).toBe('c')
    await view.key('c', 'ArrowRight')
    expect(focused()).toBe('d')
  })

  it('moves to the next Item whose label starts with the typed text', async () => {
    const view = await render({
      root: { typeahead: true },
      items: [
        { id: 'a', label: 'apple' },
        { id: 'b', label: 'banana' },
        { id: 'c', label: 'cherry' },
      ],
    })
    await view.key('a', 'c')
    expect(focused()).toBe('c')
  })

  it('asks onLoop where focus lands when it wraps', async () => {
    const onLoop = vi.fn(() => 1)
    const view = await render({ root: { onLoop } })
    await view.key('underline', 'ArrowRight')
    expect(onLoop).toHaveBeenCalledTimes(1)
    expect(focused()).toBe('italic')
  })

  it('does not let a handled key reach an outer handler by default', async () => {
    const outer = vi.fn()
    const view = await render()
    document.addEventListener('keydown', outer)
    await view.key('bold', 'ArrowRight')
    document.removeEventListener('keydown', outer)
    expect(outer).not.toHaveBeenCalled()
  })

  it('lets a handled key propagate with stopEventPropagation false', async () => {
    const outer = vi.fn()
    const view = await render({ root: { stopEventPropagation: false } })
    document.addEventListener('keydown', outer)
    await view.key('bold', 'ArrowRight')
    document.removeEventListener('keydown', outer)
    expect(outer).toHaveBeenCalledTimes(1)
  })
})

describe('Composite: highlighted index', () => {
  it('reports the move with a reason and keeps a controlled index until the parent changes it', async () => {
    const onHighlightedIndexChange = vi.fn()
    const view = await render({ root: { highlightedIndex: 0, onHighlightedIndexChange } })
    await view.key('bold', 'ArrowRight')
    expect(onHighlightedIndexChange).toHaveBeenCalledTimes(1)
    expect(onHighlightedIndexChange.mock.calls[0][0]).toBe(1)
    expect(onHighlightedIndexChange.mock.calls[0][1].reason).toBe('keyboard')
    expect(view.stops()).toEqual(['bold'])
    await view.update({ root: { highlightedIndex: 1, onHighlightedIndexChange } })
    expect(view.stops()).toEqual(['italic'])
  })

  it('moves the tab stop to an Item that takes focus from outside the keys', async () => {
    const view = await render()
    view.get('italic').focus()
    await settle()
    expect(view.stops()).toEqual(['italic'])
  })

  it('moves the tab stop to an Item whose descendant takes focus', async () => {
    const view = await render({ items: [{ id: 'a' }, { id: 'b' }] })
    const field = document.createElement('input')
    view.get('b').append(field)
    field.focus()
    await settle()
    expect(view.stops()).toEqual(['b'])
  })

  it('skips the indices of disabledIndices', async () => {
    const view = await render({ root: { disabledIndices: [1] } })
    await view.key('bold', 'ArrowRight')
    expect(focused()).toBe('underline')
  })
})

describe('Composite: onMapChange', () => {
  it('publishes the Items in DOM order with their metadata', async () => {
    const onMapChange = vi.fn()
    const metadata = { id: 1 }
    await render({
      root: { onMapChange },
      items: [
        { id: 'a', metadata },
        { id: 'b', disabled: true },
      ],
    })
    const map: Map<HTMLElement, any> = onMapChange.mock.calls.at(-1)![0]
    const entries = [...map.entries()]
    expect(entries.map(([element]) => element.dataset.testid)).toEqual(['a', 'b'])
    expect(entries[0][1].metadata).toEqual(metadata)
    expect(entries[1][1].disabled).toBe(true)
    expect(entries[0][1].index).toBe(0)
  })

  it('follows an Item added and removed', async () => {
    const onMapChange = vi.fn()
    const view = await render({ root: { onMapChange }, items: [{ id: 'a' }, { id: 'b' }] })
    await view.update({ items: [{ id: 'a' }, { id: 'x' }, { id: 'b' }] })
    expect(
      [...onMapChange.mock.calls.at(-1)![0].keys()].map((e: HTMLElement) => e.dataset.testid),
    ).toEqual(['a', 'x', 'b'])
    await view.update({ items: [{ id: 'b' }] })
    expect(
      [...onMapChange.mock.calls.at(-1)![0].keys()].map((e: HTMLElement) => e.dataset.testid),
    ).toEqual(['b'])
  })
})

describe('Composite: Items', () => {
  it('prevents the mouse down on an Item the keys skip and not on another', async () => {
    const view = await render()
    const skipped = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    view.get('strike').dispatchEvent(skipped)
    expect(skipped.defaultPrevented).toBe(true)
    const plain = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    view.get('bold').dispatchEvent(plain)
    expect(plain.defaultPrevented).toBe(false)
  })

  it('replaces the tabindex the app gives an Item', async () => {
    const view = await render({ items: [{ id: 'a' }, { id: 'b', tabindex: 0 }] })
    expect(view.get('b').getAttribute('tabindex')).toBe('-1')
  })
})

describe('Composite: Svelte idioms', () => {
  it('binds ref on the Root and an Item', async () => {
    const records: Record<string, any> = {}
    const view = await render({ record: (name: string, value: unknown) => (records[name] = value) })
    expect(records.root).toBe(view.root())
    expect(records.item?.tagName).toBe('DIV')
  })

  it('passes class and style as values and as functions of the state', async () => {
    const view = await render({
      root: {
        class: (state: { orientation: string }) => `o-${state.orientation}`,
        style: (state: { orientation: string }) => `--o: ${state.orientation}`,
      },
      items: [
        { id: 'a', class: (state: { disabled: boolean }) => (state.disabled ? 'off' : 'on') },
        {
          id: 'b',
          disabled: true,
          class: (state: { disabled: boolean }) => (state.disabled ? 'off' : 'on'),
          style: { color: 'red' },
        },
      ],
    })
    expect(view.root().className).toBe('o-both')
    expect(view.root().style.getPropertyValue('--o')).toBe('both')
    expect(view.get('a').className).toBe('on')
    expect(view.get('b').className).toBe('off')
    expect(view.get('b').style.color).toBe('red')
  })

  it('renders an Item through a render snippet with props and state', async () => {
    const view = await render({ renderItem: true })
    const bold = view.get('bold')
    expect(bold.tagName).toBe('A')
    expect(bold.getAttribute('data-rendered-disabled')).toBe('false')
    expect(bold.getAttribute('data-rendered-orientation')).toBe('both')
    expect(bold.getAttribute('tabindex')).toBe('0')
    expect(bold.textContent!.trim()).toBe('bold')
  })

  it('passes attributes and handlers through to the elements', async () => {
    const onclick = vi.fn()
    const onkeydown = vi.fn()
    const view = await render({
      root: { id: 'bar', 'aria-label': 'Formatting', onkeydown },
      items: [{ id: 'a', title: 'first', onclick }, { id: 'b' }],
    })
    expect(view.root().id).toBe('bar')
    expect(view.root().getAttribute('aria-label')).toBe('Formatting')
    expect(view.get('a').title).toBe('first')
    view.get('a').click()
    expect(onclick).toHaveBeenCalledTimes(1)
    await view.key('a', 'ArrowRight')
    expect(onkeydown).toHaveBeenCalledTimes(1)
    expect(focused()).toBe('b')
  })

  it('runs an attachment on the Root', async () => {
    const attached: HTMLElement[] = []
    const view = await render({ attach: (node: HTMLElement) => void attached.push(node) })
    expect(attached).toEqual([view.root()])
  })

  it('throws a named error for an Item outside a Root', () => {
    const container = document.createElement('div')
    document.body.append(container)
    expect(() => mount(CompositeOutsideFixture, { target: container })).toThrow(
      /CompositeRootContext is missing/,
    )
    errors.splice(0)
  })
})
