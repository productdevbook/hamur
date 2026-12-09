import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadSolid, settle } from './primitiveHarness'
import type { Loaded } from './primitiveHarness'
import { defineOwnPrimitive, OWN_TAGS } from './primitiveOwn'
import type { Seen } from './primitiveOwn'

describe('the Solid renderer', () => {
  let loaded: Loaded
  const disposers: (() => void)[] = []
  beforeAll(async () => {
    loaded = await loadSolid()
  })
  afterEach(async () => {
    for (const dispose of disposers.splice(0)) dispose()
    await settle(loaded)
    document.body.innerHTML = ''
  })

  type Props = Record<string, unknown>
  const setup = async (
    children: [string, Props][],
    root: Props = {},
    seen: Seen = { bound: [], unbound: 0, evaluated: new Map() },
    tags: Record<string, string> = OWN_TAGS,
  ) => {
    const { kernel, renderer, web, apps } = loaded
    const primitive = defineOwnPrimitive(kernel, seen)
    const instances: any[] = []
    const unwatch = kernel.watchInstances({
      kept: (instance) => void (instance.primitive === primitive && instances.push(instance)),
      destroyed: (instance) =>
        void (instance.primitive === primitive && instances.splice(instances.indexOf(instance), 1)),
    })
    const Parts = renderer.createParts(primitive, tags) as any
    const container = document.createElement('div')
    document.body.append(container)
    const dispose = web.render(apps.page(Parts, root, children) as never, container)
    disposers.push(dispose)
    await settle(loaded)
    unwatch()
    return {
      container,
      seen,
      instance: () => instances[0],
      dispose: async () => {
        dispose()
        await settle(loaded)
      },
      act: async (fn: () => void) => {
        fn()
        await settle(loaded)
      },
      q: (selector: string) => container.querySelector(selector) as HTMLElement,
    }
  }

  it('renders a reference to a part present from the first render, in the first render', async () => {
    const view = await setup(
      [
        ['Popup', {}],
        ['Trigger', {}],
        ['Label', {}],
      ],
      { defaultOpen: true },
    )
    const popup = view.q('[role="dialog"]')
    expect(popup.id).not.toBe('')
    expect(view.q('button').getAttribute('aria-controls')).toBe(popup.id)
    expect(view.q('label').getAttribute('for')).toBe(view.q('button').id)
  })

  it('renders an attribute that is empty as a boolean attribute, and an absent one not at all', async () => {
    const [disabled, setDisabled] = loaded.solid.createSignal(true)
    const view = await setup(
      [
        ['Popup', {}],
        ['Trigger', {}],
      ],
      {
        defaultOpen: true,
        get disabled() {
          return disabled()
        },
      },
    )
    expect(view.q('[role="dialog"]').hidden).toBe(true)
    expect((view.q('button') as HTMLButtonElement).disabled).toBe(true)
    setDisabled(false)
    await settle(loaded)
    expect(view.q('[role="dialog"]').hidden).toBe(false)
    expect((view.q('button') as HTMLButtonElement).disabled).toBe(false)
    expect(view.q('button').hasAttribute('disabled')).toBe(false)
  })

  it("renders the author's id over the primitive's, and the primitive's without one", async () => {
    const view = await setup([
      ['Title', {}],
      ['Title', { id: 'mine' }],
    ])
    expect([...view.container.querySelectorAll('h2')].map((el) => el.id)).toEqual([
      'primitive-title',
      'mine',
    ])
  })

  it('renders a class and a style that are functions of the part state', async () => {
    const view = await setup([], {
      class: (state: { open: boolean }) => (state.open ? 'is-open' : 'is-closed'),
      style: (state: { open: boolean }) => ({ opacity: state.open ? '1' : '0.5' }),
    })
    expect(view.q('div').className).toBe('is-closed')
    expect(view.q('div').style.opacity).toBe('0.5')
    await view.act(() => view.instance().api.setOpen(true))
    expect(view.q('div').className).toBe('is-open')
    expect(view.q('div').style.opacity).toBe('1')
  })

  it("hands a `render` function the part's props, and a state that follows the part", async () => {
    const seen: boolean[] = []
    const view = await setup([], {
      render: (props: Props, state: { open: boolean }) => {
        const element = document.createElement('section')
        loaded.web.spread(element, props)
        loaded.solid.createRenderEffect(
          () => state.open,
          (open) => void seen.push(open),
        )
        return element
      },
    })
    expect(view.q('section').hasAttribute('data-open')).toBe(false)
    await view.act(() => view.instance().api.setOpen(true))
    expect(view.q('section').hasAttribute('data-open')).toBe(true)
    expect(seen).toEqual([false, true])
  })

  it("gives the user's `ref` the element, and runs a handler for another event on it", async () => {
    const refs: Element[] = []
    const onFocus = vi.fn()
    const view = await setup([['Trigger', { ref: (el: Element) => refs.push(el), onFocus }]])
    expect(refs).toEqual([view.q('button')])
    await view.act(() => view.q('button').dispatchEvent(new FocusEvent('focus')))
    expect(onFocus).toHaveBeenCalledTimes(1)
  })

  it('calls a handler given as `[handler, data]` as `handler(data, event)` and still runs the part', async () => {
    const order: string[] = []
    const handler = vi.fn((_data: string, _event: Event) => void order.push('user'))
    const view = await setup([['Trigger', { onClick: [handler, 'data'] }]])
    const button = view.q('button')
    await view.act(() => button.click())
    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler.mock.calls[0][0]).toBe('data')
    expect(handler.mock.calls[0][1]).toBeInstanceOf(MouseEvent)
    expect(view.instance().state.open).toBe(true)
  })

  it('skips the part for a `[handler, data]` handler that calls `preventBaseUIHandler()`, as for a function', async () => {
    const tuple = [(_: unknown, event: any) => event.preventBaseUIHandler(), 0]
    const view = await setup([
      ['Trigger', { onClick: tuple }],
      ['Trigger', { onClick: (event: any) => event.preventBaseUIHandler() }],
    ])
    const [first, second] = [...view.container.querySelectorAll('button')]
    await view.act(() => first.click())
    expect(view.instance().state.open).toBe(false)
    await view.act(() => second.click())
    expect(view.instance().state.open).toBe(false)
  })

  it('follows a `[handler, data]` handler that changes', async () => {
    const [handler, setHandler] = loaded.solid.createSignal<unknown>([vi.fn(), 'one'])
    const second = vi.fn()
    const view = await setup([
      [
        'Trigger',
        {
          get onClick() {
            return handler()
          },
        },
      ],
    ])
    setHandler([second, 'two'])
    await settle(loaded)
    await view.act(() => view.q('button').click())
    expect(second).toHaveBeenCalledTimes(1)
    expect(second.mock.calls[0][0]).toBe('two')
  })

  it('runs a capture-phase handler of a part before its target phase, as a function or a tuple', async () => {
    const order: string[] = []
    const view = await setup([
      [
        'Trigger',
        {
          onClickCapture: () => order.push('capture'),
          onFocusCapture: [(data: string) => order.push(`focus:${data}`), 'tuple'],
          onClick: () => order.push('click'),
        },
      ],
    ])
    const button = view.q('button')
    await view.act(() => button.dispatchEvent(new FocusEvent('focus')))
    await view.act(() => button.click())
    expect(order).toEqual(['focus:tuple', 'capture', 'click'])
    expect(button.hasAttribute('onclickcapture')).toBe(false)
  })

  it.each([
    { tag: 'button', disabled: false },
    { tag: 'span', disabled: false },
    { tag: 'button', disabled: true },
    { tag: 'span', disabled: true },
  ])(
    'a pressable $tag with disabled $disabled calls the press handlers only when enabled, and the others always',
    async ({ tag, disabled }) => {
      const names = ['onClick', 'onKeyDown', 'onKeyUp', 'onMouseDown', 'onPointerDown'] as const
      const handlers = Object.fromEntries(names.map((name) => [name, vi.fn()]))
      const other = { onPointerUp: vi.fn(), onClickCapture: vi.fn(), onMouseEnter: vi.fn() }
      const view = await setup([['Trigger', { ...handlers, ...other }]], { disabled }, undefined, {
        ...OWN_TAGS,
        trigger: tag,
      })
      const element = view.q(tag)
      await view.act(() => {
        element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
        element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
        element.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
        element.dispatchEvent(new KeyboardEvent('keyup', { key: 'a', bubbles: true }))
        element.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
        element.dispatchEvent(new MouseEvent('mouseenter'))
        element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      })
      for (const handler of Object.values(handlers)) {
        expect(handler).toHaveBeenCalledTimes(disabled ? 0 : 1)
      }
      expect(other.onPointerUp).toHaveBeenCalledTimes(1)
      expect(other.onMouseEnter).toHaveBeenCalledTimes(1)
      expect(other.onClickCapture).toHaveBeenCalledTimes(1)
    },
  )

  it('sends no click for Enter on a disabled pressable part, and does for an enabled one', async () => {
    for (const disabled of [true, false]) {
      const onClick = vi.fn()
      const view = await setup([['Trigger', { onClick }]], { disabled }, undefined, {
        ...OWN_TAGS,
        trigger: 'span',
      })
      await view.act(() => {
        view
          .q('span')
          .dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
          )
      })
      expect(onClick).toHaveBeenCalledTimes(disabled ? 0 : 1)
      await view.dispose()
    }
  })

  it('binds a part once its element is in the document, and releases it when the part leaves', async () => {
    const view = await setup([])
    expect(view.seen.bound).toEqual([true])
    expect(view.seen.unbound).toBe(0)
    await view.dispose()
    expect(view.seen.unbound).toBe(1)
  })

  it.each([{ tag: 'a' }, { tag: 'p' }])(
    'renders a $tag the same way, bound once',
    async ({ tag }) => {
      const view = await setup([], { defaultOpen: true }, undefined, { root: tag })
      const element = view.q(tag)
      expect(element.hasAttribute('data-open')).toBe(true)
      expect(view.seen.bound).toEqual([true])
      await view.act(() => view.instance().api.point(2))
      expect(element.getAttribute('data-pointer')).toBe('2')
    },
  )

  it('reports a change of a controlled option to its callback, and follows the option', async () => {
    const onOpenChange = vi.fn()
    const view = await setup(
      [
        ['Trigger', {}],
        ['Popup', {}],
      ],
      { open: false, onOpenChange },
    )
    await view.act(() => view.q('button').click())
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(view.q('[role="dialog"]')).toBe(null)
  })

  it('keeps the instance until the root is gone, then destroys it', async () => {
    const view = await setup([])
    expect(view.instance()).toBeDefined()
    const instance = view.instance()
    await view.dispose()
    expect(instance.destroyed).toBe(true)
  })

  it('evaluates again for a changed slot prop, once, and writes the attribute', async () => {
    const [tone, setTone] = loaded.solid.createSignal('plain')
    const view = await setup([
      [
        'Label',
        {
          get tone() {
            return tone()
          },
        },
      ],
    ])
    expect(view.q('label').getAttribute('data-tone')).toBe('plain')
    const before = view.seen.evaluated.get('label:data-tone')!
    setTone('loud')
    await settle(loaded)
    expect(view.q('label').getAttribute('data-tone')).toBe('loud')
    expect(view.seen.evaluated.get('label:data-tone')! - before).toBe(1)
  })

  it('runs no part effect for a change only `live` reads', async () => {
    const classes = vi.fn()
    const view = await setup([], { class: (state: unknown) => void classes(state) })
    const runs = classes.mock.calls.length
    const evaluated = view.seen.evaluated.get('root:data-disabled')
    await view.act(() => view.instance().api.point(3))
    expect(view.q('div').getAttribute('data-pointer')).toBe('3')
    expect(classes.mock.calls.length).toBe(runs)
    expect(view.seen.evaluated.get('root:data-disabled')).toBe(evaluated)
  })
})
