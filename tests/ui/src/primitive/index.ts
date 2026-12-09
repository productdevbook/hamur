import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest'
import type * as Kernel from '../../../../packages/ui-core/src/primitive/index'
import { defineConformancePrimitive } from './fixture'
import type { Calls, ConformancePrimitive } from './fixture'

export { defineConformancePrimitive }
export type { Calls, ConformancePrimitive }

const evaluations = (calls: Calls, attribute: string) => calls.get(attribute) ?? 0
export type Slot = 'root' | 'item' | 'trigger' | 'popup'
type Handlers = Record<string, (event: Event) => void>

/** One part of the tree, in neutral terms each harness spells in its framework. */
export interface PartSpec {
  /** Props besides handlers: `id`, an item's `key`, plain attributes. */
  props?: Record<string, unknown>
  /** The user's handlers, by DOM event type. */
  on?: Handlers
  /** A class name as a function of the part's state. */
  className?: (state: any) => string | undefined
  /** Renders the part as another element, with its own attributes and handlers. */
  render?: { tag: string; attrs?: Record<string, string>; on?: Handlers }
  /**
   * Renders the part through the `item` part with this key, its attribute `data-key` set to it:
   * React's `render={<Item />}` and each framework's spelling (Angular: the part's directive
   * bound before the Item's on one element).
   */
  renderItem?: number
}

/**
 * The tree every harness renders: the root part (tag `span`) holding one `item` part (`span`)
 * per key of `items`, with the attribute `data-key` set to its key, then the `trigger`
 * (`button`) and the `popup` (`div`) when given.
 */
export interface TreeSpec {
  options?: Record<string, unknown>
  root?: PartSpec
  items?: number[]
  trigger?: PartSpec
  popup?: PartSpec
}

export interface MountedTree {
  container: HTMLElement
  /** How many times a part rendered, its first render included (an item by its key). */
  renders(slot: Slot, key?: number): number
  /** Renders the root again with these options. */
  update(options: Record<string, unknown>): Promise<void>
  /** Runs `fn` (an api call, a DOM event) as the framework wants an outside update run. */
  act(fn: () => void): Promise<void>
  unmount(): Promise<void>
}

export interface RendererHarness {
  /** The kernel the renderer was built with. */
  readonly kernel: typeof Kernel
  mount(primitive: ConformancePrimitive, tree: TreeSpec): Promise<MountedTree>
  /** The server's HTML of the tree. */
  renderToString(primitive: ConformancePrimitive, tree: TreeSpec): Promise<string>
  /** Hydrates `container`, which holds the server's HTML of the same tree. */
  hydrate(
    container: HTMLElement,
    primitive: ConformancePrimitive,
    tree: TreeSpec,
  ): Promise<MountedTree>
}

/**
 * The renderer conformance suite (02 · Generic renderers, BN-434): what every framework's
 * renderer does with the same test primitive. `load` builds the kernel and the renderer. `skip`
 * names the tests a renderer has no spelling for (the web package's elements take no `render`).
 */
export function definePrimitiveRendererSuite(
  name: string,
  load: () => Promise<RendererHarness>,
  skip: readonly string[] = [],
) {
  const it = ((title: string, fn: () => Promise<void>) =>
    (skip.includes(title) ? test.skip : test)(title, fn)) as typeof test
  describe(`${name} renderer conformance`, () => {
    let harness: RendererHarness
    const mounted: MountedTree[] = []
    beforeAll(async () => {
      harness = await load()
    })
    afterEach(async () => {
      for (const tree of mounted.splice(0)) await tree.unmount()
      document.body.innerHTML = ''
      vi.restoreAllMocks()
    })

    const setup = async (tree: TreeSpec = {}, log?: string[]) => {
      const calls: Calls = new Map()
      const primitive = defineConformancePrimitive(harness.kernel, calls, log)
      const kept: Kernel.AnyInstance[] = []
      const unwatch = harness.kernel.watchInstances({
        kept: (instance) => {
          if (instance.primitive === primitive) kept.push(instance)
        },
      })
      const view = await harness.mount(primitive, tree)
      unwatch()
      mounted.push(view)
      const instance = kept[kept.length - 1] as Kernel.Instance<ConformancePrimitive>
      const q = (selector: string) => view.container.querySelector(selector) as HTMLElement
      return {
        ...view,
        calls,
        instance,
        root: () => q('[role="switch"]'),
        item: (key: number) => q(`[data-key="${key}"]`),
        trigger: () => q('button'),
        popup: () => q('[role="dialog"]'),
      }
    }

    it("renders each part's attributes, and an absent part not at all", async () => {
      const view = await setup({ options: { defaultChecked: true }, items: [0], popup: {} })
      const root = view.root()
      expect(root.tagName).toBe('SPAN')
      expect(root.getAttribute('aria-checked')).toBe('true')
      expect(root.getAttribute('aria-orientation')).toBe('horizontal')
      expect(root.getAttribute('data-orientation')).toBe('horizontal')
      expect(root.hasAttribute('data-disabled')).toBe(false)
      expect(view.item(0).hasAttribute('data-highlighted')).toBe(false)
      expect(view.popup()).toBe(null)
    })

    describe('data-slot (decision 90)', () => {
      it("writes each part's name, the primitive's name on the root", async () => {
        const view = await setup({ items: [0], trigger: {}, popup: {} })
        await view.act(() => view.instance.api.setOpen(true))
        expect(view.root().getAttribute('data-slot')).toBe('conformance')
        expect(view.item(0).getAttribute('data-slot')).toBe('conformance-item')
        expect(view.trigger().getAttribute('data-slot')).toBe('conformance-trigger')
        expect(view.popup().getAttribute('data-slot')).toBe('conformance-popup')
      })

      it("lets the author's value replace the slot's, directly and on a render element", async () => {
        const view = await setup({
          root: { render: { tag: 'em', attrs: { 'data-slot': 'theirs' } } },
          trigger: { props: { 'data-slot': 'mine' } },
        })
        expect(view.root().tagName).toBe('EM')
        expect(view.root().getAttribute('data-slot')).toBe('theirs')
        expect(view.trigger().getAttribute('data-slot')).toBe('mine')
      })

      it("keeps the outer part's value through a part rendered by `render`", async () => {
        const view = await setup({ trigger: { renderItem: 9 } })
        const element = view.item(9)
        expect(view.container.querySelectorAll('[data-slot="conformance-item"]').length).toBe(0)
        expect(element.getAttribute('data-slot')).toBe('conformance-trigger')
      })
    })

    it("lets the author's attribute win over the slot's", async () => {
      const view = await setup({ root: { props: { 'aria-orientation': 'vertical' } } })
      const root = view.root()
      expect(root.getAttribute('aria-orientation')).toBe('vertical')
      expect(root.getAttribute('data-orientation')).toBe('horizontal')
    })

    describe('user handlers', () => {
      it("run before the press, which the user's preventDefault() does not skip", async () => {
        const seen: boolean[] = []
        const view = await setup({
          root: {
            on: {
              click: (event) => {
                seen.push(view.instance.state.checked)
                event.preventDefault()
              },
            },
          },
        })
        await view.act(() => view.root().click())
        expect(seen).toEqual([false])
        expect(view.root().getAttribute('aria-checked')).toBe('true')
      })

      it('skip the press with preventBaseUIHandler()', async () => {
        const view = await setup({
          root: {
            on: {
              click: (event) =>
                (event as Event & { preventBaseUIHandler(): void }).preventBaseUIHandler(),
            },
          },
        })
        await view.act(() => view.root().click())
        expect(view.root().getAttribute('aria-checked')).toBe('false')
      })

      it("run before the slot's own handler for any event type", async () => {
        const seen: unknown[] = []
        const view = await setup({
          items: [0],
          root: { on: { keydown: () => seen.push(view.instance.state.highlighted.value) } },
        })
        await view.act(() => {
          view.root().dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
        })
        expect(seen).toEqual([undefined])
        expect(view.item(0).hasAttribute('data-highlighted')).toBe(true)
      })

      it('run once each', async () => {
        const onClick = vi.fn()
        const view = await setup({ root: { on: { click: onClick } } })
        await view.act(() => view.root().click())
        expect(onClick).toHaveBeenCalledTimes(1)
      })
    })

    describe('render', () => {
      it("merges an element's attributes and handlers, the element's attributes winning", async () => {
        const onClick = vi.fn()
        const view = await setup({
          root: {
            render: {
              tag: 'em',
              attrs: { 'data-own': 'yes', 'aria-orientation': 'vertical' },
              on: { click: onClick },
            },
          },
        })
        const root = view.root()
        expect(root.tagName).toBe('EM')
        expect(root.getAttribute('data-own')).toBe('yes')
        expect(root.getAttribute('aria-orientation')).toBe('vertical')
        expect(root.getAttribute('data-orientation')).toBe('horizontal')
        expect(root.getAttribute('aria-checked')).toBe('false')
        await view.act(() => root.click())
        expect(onClick).toHaveBeenCalledTimes(1)
        expect(view.root().getAttribute('aria-checked')).toBe('true')
      })

      it("gives a class name function the part's state", async () => {
        const view = await setup({
          root: { className: (state) => (state.checked ? 'on' : 'off') },
        })
        expect(view.root().className).toBe('off')
        await view.act(() => view.instance.api.toggle())
        expect(view.root().className).toBe('on')
      })
    })

    describe('ids and references', () => {
      it("names the popup's generated id while it is present, and nothing while it is absent", async () => {
        const view = await setup({ trigger: {}, popup: {} })
        expect(view.trigger().hasAttribute('aria-controls')).toBe(false)
        await view.act(() => view.instance.api.setOpen(true))
        const popup = view.popup()
        expect(popup.id).not.toBe('')
        expect(view.trigger().getAttribute('aria-controls')).toBe(popup.id)
      })

      it("names the author's id, which the part renders", async () => {
        const view = await setup({ trigger: {}, popup: { props: { id: 'my-popup' } } })
        await view.act(() => view.instance.api.setOpen(true))
        expect(view.popup().id).toBe('my-popup')
        expect(view.trigger().getAttribute('aria-controls')).toBe('my-popup')
      })

      it('names the highlighted item of a keyed slot', async () => {
        const view = await setup({ items: [0, 1], trigger: {} })
        await view.act(() => view.instance.api.highlight(1))
        expect(view.trigger().getAttribute('aria-activedescendant')).toBe(view.item(1).id)
        expect(view.item(1).id).not.toBe(view.item(0).id)
      })
    })

    describe('presence', () => {
      it('mounts and unmounts a part as `present` says', async () => {
        const view = await setup({ popup: {} })
        expect(view.popup()).toBe(null)
        await view.act(() => view.instance.api.setOpen(true))
        expect(view.popup()).not.toBe(null)
        await view.act(() => view.instance.api.setOpen(false))
        expect(view.popup()).toBe(null)
      })
    })

    describe('server rendering and hydration', () => {
      const tree: TreeSpec = {
        options: { defaultChecked: true, orientation: 'vertical' },
        items: [0, 1],
        trigger: {},
        popup: {},
      }

      it("writes the parts' attributes on the server, and no `live` attribute", async () => {
        const html = await harness.renderToString(defineConformancePrimitive(harness.kernel), tree)
        const container = document.createElement('div')
        container.innerHTML = html
        const root = container.querySelector('[role="switch"]')!
        expect(root.getAttribute('aria-checked')).toBe('true')
        expect(root.getAttribute('aria-orientation')).toBe('vertical')
        expect(root.getAttribute('data-platform')).toBe('server')
        expect(root.hasAttribute('data-pointer')).toBe(false)
        expect(container.querySelectorAll('[data-key]').length).toBe(2)
        expect(container.querySelector('[role="dialog"]')).toBe(null)
      })

      it('hydrates with no warning, then applies the `client` stage', async () => {
        const primitive = defineConformancePrimitive(harness.kernel)
        const container = document.createElement('div')
        container.innerHTML = await harness.renderToString(primitive, tree)
        document.body.append(container)
        const root = container.querySelector('[role="switch"]')!
        expect(root.getAttribute('data-platform')).toBe('server')
        const errors = vi.spyOn(console, 'error')
        const warnings = vi.spyOn(console, 'warn')
        const view = await harness.hydrate(container, primitive, tree)
        mounted.push(view)
        expect(errors).not.toHaveBeenCalled()
        expect(warnings).not.toHaveBeenCalled()
        expect(container.querySelector('[role="switch"]')).toBe(root)
        expect(root.getAttribute('data-platform')).toBe('browser')
      })

      it("keeps the outer part's `data-slot` through `render` on the server and after hydration, with no warning", async () => {
        const through: TreeSpec = { items: [0], trigger: { renderItem: 9 } }
        const primitive = defineConformancePrimitive(harness.kernel)
        const container = document.createElement('div')
        container.innerHTML = await harness.renderToString(primitive, through)
        document.body.append(container)
        const element = container.querySelector('[data-key="9"]')!
        expect(element.getAttribute('data-slot')).toBe('conformance-trigger')
        expect(container.querySelector('[data-key="0"]')!.getAttribute('data-slot')).toBe(
          'conformance-item',
        )
        const errors = vi.spyOn(console, 'error')
        const warnings = vi.spyOn(console, 'warn')
        const view = await harness.hydrate(container, primitive, through)
        mounted.push(view)
        expect(errors).not.toHaveBeenCalled()
        expect(warnings).not.toHaveBeenCalled()
        expect(container.querySelector('[data-key="9"]')).toBe(element)
        expect(element.getAttribute('data-slot')).toBe('conformance-trigger')
      })

      it('applies the `client` stage after a mount in the browser', async () => {
        const view = await setup()
        expect(view.root().getAttribute('data-platform')).toBe('browser')
      })
    })

    describe('commits (decision 186)', () => {
      it("commits the root once every part of the first pass is bound, in the binds' task", async () => {
        const log: string[] = []
        await setup({ items: [0, 1], trigger: {} }, log)
        const first = log.indexOf('commit')
        expect(first).toBeGreaterThan(-1)
        const before = log.slice(0, first).filter((entry) => entry.startsWith('bind'))
        expect(before.sort()).toEqual(
          ['bind item 0', 'bind item 1', 'bind root', 'bind trigger'].sort(),
        )
        expect(log.indexOf('microtask')).toBeGreaterThan(first)
      })

      it('commits a hydrated root once every part of the first pass is bound', async () => {
        const tree: TreeSpec = { items: [0, 1], trigger: {} }
        const container = document.createElement('div')
        container.innerHTML = await harness.renderToString(
          defineConformancePrimitive(harness.kernel),
          tree,
        )
        document.body.append(container)
        const log: string[] = []
        const view = await harness.hydrate(
          container,
          defineConformancePrimitive(harness.kernel, new Map(), log),
          tree,
        )
        mounted.push(view)
        const first = log.indexOf('commit')
        expect(first).toBeGreaterThan(-1)
        const before = log.slice(0, first).filter((entry) => entry.startsWith('bind'))
        expect(before.sort()).toEqual(
          ['bind item 0', 'bind item 1', 'bind root', 'bind trigger'].sort(),
        )
      })

      it('commits nothing on the server', async () => {
        const log: string[] = []
        const primitive = defineConformancePrimitive(harness.kernel, new Map(), log)
        await harness.renderToString(primitive, { items: [0], trigger: {} })
        await Promise.resolve()
        expect(log.filter((entry) => entry === 'commit')).toEqual([])
      })

      it("calls a part's `watchProps` listener once the element shows its evaluation's style and class", async () => {
        const log: string[] = []
        const view = await setup({ root: { className: (state) => `size-${state.size}` } }, log)
        log.length = 0
        await view.act(() => view.instance.api.resize(2))
        expect(view.root().getAttribute('style')).toContain('width: 2px')
        const updates = log.filter((entry) => entry.startsWith('update root'))
        expect(updates.length).toBeGreaterThan(0)
        expect([...new Set(updates)]).toEqual([
          `update root ${view.root().getAttribute('style')} size-2`,
        ])
      })
    })

    describe('counters', () => {
      it('renders a part once per update of the options, evaluating each attribute once', async () => {
        const view = await setup({ options: { checked: false } })
        const names = ['root:aria-checked', 'root:data-disabled', 'root:orientation']
        const before = names.map((n) => evaluations(view.calls, n))
        const renders = view.renders('root')
        await view.update({ checked: true, disabled: true, orientation: 'vertical' })
        expect(view.renders('root') - renders).toBe(1)
        expect(names.map((n, i) => evaluations(view.calls, n) - before[i])).toEqual([1, 1, 1])
        expect(view.root().getAttribute('data-orientation')).toBe('vertical')
        const toggled = evaluations(view.calls, 'root:aria-checked')
        await view.update({ checked: false })
        expect(evaluations(view.calls, 'root:aria-checked') - toggled).toBe(1)
      })

      it('renders a part once on a change of a key it read, and no part that did not read it', async () => {
        const view = await setup({ items: [0, 1] })
        const before = [view.renders('root'), view.renders('item', 0)]
        await view.act(() => view.instance.api.toggle())
        expect(view.renders('root') - before[0]).toBe(1)
        expect(view.renders('item', 0) - before[1]).toBe(0)
        expect(view.root().getAttribute('aria-checked')).toBe('true')
      })

      it('renders no part on a change only `live` reads, and writes the attribute', async () => {
        const view = await setup()
        expect(view.root().getAttribute('data-pointer')).toBe('0')
        const before = view.renders('root')
        await view.act(() => view.instance.api.point(4))
        expect(view.root().getAttribute('data-pointer')).toBe('4')
        expect(view.renders('root') - before).toBe(0)
      })

      it('renders the two items whose highlight changed, and evaluates them once each', async () => {
        const keys = Array.from({ length: 50 }, (_, key) => key)
        const view = await setup({ items: keys })
        await view.act(() => view.instance.api.highlight(10))
        const before = keys.map((key) => view.renders('item', key))
        const evaluated = evaluations(view.calls, 'item:data-highlighted')
        await view.act(() => view.instance.api.highlight(11))
        const rendered = keys.filter((key, index) => view.renders('item', key) !== before[index])
        expect(rendered).toEqual([10, 11])
        expect(view.renders('item', 11) - before[11]).toBe(1)
        expect(evaluations(view.calls, 'item:data-highlighted') - evaluated).toBe(2)
        expect(view.item(11).hasAttribute('data-highlighted')).toBe(true)
        expect(view.item(10).hasAttribute('data-highlighted')).toBe(false)
      })
    })
  })
}
