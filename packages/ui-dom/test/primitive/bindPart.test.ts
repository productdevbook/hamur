// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { defineTestPrimitive } from '../../../ui-core/test/primitive/fixture'
import { bindPart } from '../../src/primitive'
import { mount } from './mount'

const preventBaseUIHandler = (event: MouseEvent & { preventBaseUIHandler(): void }) =>
  event.preventBaseUIHandler()

describe('bindPart', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0)) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const create = (primitive = defineTestPrimitive(k.kernel), options = {}) =>
    k.kernel.createInstance(primitive, { host: k.testHost.host(), options })
  const render = (...args: Parameters<typeof mount>) => {
    const part = mount(...args)
    unmounts.push(part.unmount)
    return part
  }

  describe('press', () => {
    it.each([
      { name: 'a click', fire: (el: HTMLElement) => el.click() },
      {
        name: 'Enter on an element that is not a native button',
        fire: (el: HTMLElement) =>
          el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })),
      },
      {
        name: 'Space on an element that is not a native button',
        fire: (el: HTMLElement) => {
          el.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
          el.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true }))
        },
      },
    ])('runs once on $name', ({ fire }) => {
      const instance = create()
      const { element } = render(instance, 'root')
      fire(element)
      expect(instance.state.checked).toBe(true)
      expect(element.getAttribute('aria-checked')).toBe('true')
    })

    it('leaves Enter on a native button to the browser', () => {
      const instance = create()
      const { element } = render(instance, 'root', { tag: 'button' })
      element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      expect(instance.state.checked).toBe(false)
    })

    it('leaves Enter on a link to the browser and activates it with Space', () => {
      const instance = create()
      const { element } = render(instance, 'root', { tag: 'a' })
      element.setAttribute('href', '#target')
      const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
      element.dispatchEvent(enter)
      expect(enter.defaultPrevented).toBe(false)
      expect(instance.state.checked).toBe(false)
      element.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
      element.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true }))
      expect(instance.state.checked).toBe(true)
    })

    it.each([
      { name: 'prevented', prevent: true, checked: false },
      { name: 'not prevented', prevent: false, checked: true },
    ])("activates with a key whose default the user's handler $name", ({ prevent, checked }) => {
      const instance = create()
      const onKeyDown = (event: KeyboardEvent) => {
        if (prevent) event.preventDefault()
      }
      const { element } = render(instance, 'root', { props: { onKeyDown } })
      element.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
      )
      expect(instance.state.checked).toBe(checked)
    })

    it("runs after the user's handler, which preventDefault() does not skip", () => {
      const instance = create()
      const seen: boolean[] = []
      const onClick = (event: MouseEvent) => {
        seen.push(instance.state.checked)
        event.preventDefault()
      }
      const { element } = render(instance, 'root', { props: { onClick } })
      element.click()
      expect(seen).toEqual([false])
      expect(instance.state.checked).toBe(true)
    })

    it("is skipped by preventBaseUIHandler() in the user's handler", () => {
      const instance = create()
      const { element } = render(instance, 'root', {
        props: { onClick: preventBaseUIHandler },
      })
      element.click()
      expect(instance.state.checked).toBe(false)
    })

    it.each([
      { name: 'disabled', disabled: true, calls: 0, checked: false },
      { name: 'enabled', disabled: false, calls: 3, checked: true },
    ])(
      "calls the user's click and key handlers and activates on Enter only while $name",
      ({ disabled, calls, checked }) => {
        const instance = create(undefined, { disabled })
        const handler = vi.fn()
        const { element } = render(instance, 'root', {
          props: { onClick: handler, onKeyDown: handler, onKeyUp: handler },
        })
        element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
        element.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true }))
        expect(handler).toHaveBeenCalledTimes(calls)
        expect(instance.state.checked).toBe(checked)
      },
    )

    it("runs from `dispatch` once a renderer's user handler deferred it", () => {
      const keydowns: string[] = []
      const behavior = {
        name: 'keys',
        slots: { root: { on: { keydown: () => keydowns.push('on') } } },
      }
      const instance = create(k.internals.extend(defineTestPrimitive(k.kernel), [behavior]))
      const element = document.createElement('span')
      document.body.append(element)
      const deferred: Event[] = []
      const onKeyDown = (event: KeyboardEvent & { preventBaseUIHandler(): void }) => {
        deferred.push(event)
        event.preventBaseUIHandler()
      }
      const unbind = bindPart(instance, 'root', element, { onKeyDown })
      unmounts.push(unbind)
      element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      expect(keydowns).toEqual([])
      expect(instance.state.checked).toBe(false)
      unbind.dispatch(deferred[0])
      expect(keydowns).toEqual(['on'])
      expect(instance.state.checked).toBe(true)
    })
  })

  it('runs `on` handlers in `uses` order, and `bind` once with its cleanups in reverse', () => {
    const calls: string[] = []
    const behavior = (name: string) => ({
      name,
      slots: {
        root: {
          on: { keydown: () => calls.push(`keydown ${name}`) },
          bind: () => {
            calls.push(`bind ${name}`)
            return () => calls.push(`cleanup ${name}`)
          },
        },
      },
    })
    const primitive = k.internals.extend(defineTestPrimitive(k.kernel), [
      behavior('first'),
      behavior('second'),
    ])
    const instance = create(primitive)
    const part = render(instance, 'root')
    part.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
    instance.api.toggle()
    expect(calls).toEqual(['bind first', 'bind second', 'keydown first', 'keydown second'])
    part.unmount()
    expect(calls.slice(4)).toEqual(['cleanup second', 'cleanup first'])
  })

  it('runs an `outer` part first on its element, and once on a descendant', () => {
    const calls: string[] = []
    const recording = (name: string) =>
      create(
        k.internals.extend(defineTestPrimitive(k.kernel), [
          { name, slots: { root: { on: { keydown: () => calls.push(name) } } } },
        ]),
      )
    const element = document.createElement('span')
    const child = document.createElement('span')
    element.append(child)
    document.body.append(element)
    unmounts.push(bindPart(recording('inner'), 'root', element))
    unmounts.push(bindPart(recording('outer'), 'root', element, {}, { outer: true }))
    element.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
    expect(calls).toEqual(['outer', 'inner'])
    calls.length = 0
    child.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
    expect(calls).toEqual(['inner', 'outer'])
  })

  it('writes a `live` attribute on a change with no call back into the framework', () => {
    const instance = create()
    const part = render(instance, 'root')
    expect(part.element.getAttribute('data-pointer')).toBe('0')
    const renders = part.renders
    instance.api.point(7)
    expect(part.element.getAttribute('data-pointer')).toBe('7')
    expect(part.renders).toBe(renders)
  })

  it("releases a keyed part's key once its last binding is unbound", async () => {
    const instance = create()
    const element = document.createElement('span')
    const item = instance.part('item', { key: 1 })
    const unbinds = Array.from({ length: 3 }, () => bindPart(instance, 'item', element, { key: 1 }))
    for (const unbind of unbinds.slice(1)) unbind()
    await Promise.resolve()
    expect(instance.part('item', { key: 1 })).toBe(item)
    unbinds[0]()
    await Promise.resolve()
    expect(instance.part('item', { key: 1 })).not.toBe(item)
  })

  it('stops writing `live` attributes once unbound', () => {
    const instance = create()
    const element = document.createElement('span')
    const unbind = bindPart(instance, 'root', element)
    unbind()
    instance.api.point(3)
    expect(element.getAttribute('data-pointer')).toBe('0')
  })

  describe('presence', () => {
    it('marks the entry with data-starting-style until the next frame', async () => {
      const instance = create()
      const popup = render(instance, 'popup')
      instance.api.setOpen(true)
      expect(popup.element.isConnected).toBe(true)
      expect(popup.element.hasAttribute('data-starting-style')).toBe(true)
      await new Promise((resolve) => requestAnimationFrame(resolve))
      expect(popup.element.hasAttribute('data-starting-style')).toBe(false)
    })

    it('keeps the part with data-ending-style until its animations finish', async () => {
      const instance = create()
      const popup = render(instance, 'popup')
      instance.api.setOpen(true)
      const finished = Promise.withResolvers<void>()
      Object.assign(popup.element, {
        getAnimations: () => [
          { finished: finished.promise, effect: { getComputedTiming: () => ({ iterations: 1 }) } },
        ],
      })
      instance.api.setOpen(false)
      expect(popup.element.isConnected).toBe(true)
      expect(popup.element.hasAttribute('data-ending-style')).toBe(true)
      await new Promise((resolve) => requestAnimationFrame(resolve))
      expect(popup.element.isConnected).toBe(true)
      finished.resolve()
      await vi.waitFor(() => {
        expect(popup.element.isConnected).toBe(false)
      })
    })
  })

  describe.each([
    { presence: true, exits: true },
    { presence: false, exits: false },
  ])('presence: $presence', ({ presence, exits }) => {
    it('waits for the exit only with presence', () => {
      const instance = create()
      instance.api.setOpen(true)
      const element = document.createElement('div')
      document.body.append(element)
      Object.assign(element, {
        getAnimations: () => [
          { finished: new Promise(() => {}), effect: { getComputedTiming: () => ({}) } },
        ],
      })
      const unbind = bindPart(instance, 'popup', element, {}, { presence })
      const handle = instance.part('popup')
      expect(handle.evaluate().present).toBe(true)
      expect(element.hasAttribute('data-starting-style')).toBe(presence)
      instance.api.setOpen(false)
      expect(handle.evaluate().present).toBe(exits)
      unbind()
    })
  })

  describe('an asleep instance', () => {
    it('adds no document or window listener, runs no bind and subscribes to nothing before its first event', () => {
      const added = { document: 0, window: 0 }
      vi.spyOn(document, 'addEventListener').mockImplementation(() => {
        added.document += 1
      })
      vi.spyOn(window, 'addEventListener').mockImplementation(() => {
        added.window += 1
      })
      const binds = vi.fn(() => {
        document.addEventListener('pointerdown', () => {})
      })
      const primitive = k.internals.extend(
        defineTestPrimitive(k.kernel, new Map(), { sleepy: true }),
        [{ name: 'outside', slots: { root: { bind: binds } } }],
      )
      const before = k.stats.subscriptions
      const instance = create(primitive)
      const root = render(instance, 'root')
      render(instance, 'trigger')
      expect([added.document, added.window, binds.mock.calls.length]).toEqual([0, 0, 0])
      expect(k.stats.subscriptions - before).toBe(0)

      root.element.click()
      expect(instance.awake).toBe(true)
      expect(instance.state.checked).toBe(true)
      expect(root.element.getAttribute('aria-checked')).toBe('true')
      expect(binds).toHaveBeenCalledTimes(1)
      expect(added.document).toBe(1)
    })

    it('wakes on an event that reaches no api, then builds what it deferred', () => {
      const binds = vi.fn()
      const primitive = k.internals.extend(
        defineTestPrimitive(k.kernel, new Map(), { sleepy: true }),
        [{ name: 'probe', slots: { root: { bind: binds } } }],
      )
      const instance = create(primitive)
      const root = render(instance, 'root')
      expect(root.element.hasAttribute('data-pointer')).toBe(false)
      root.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
      expect(instance.awake).toBe(true)
      expect(binds).toHaveBeenCalledTimes(1)
      expect(root.element.getAttribute('data-pointer')).toBe('0')
    })
  })

  it('allocates watchers on first use and dispatches a snapshot after waking', () => {
    const seen: string[] = []
    const cleanup = vi.fn()
    let watch!: (fn: () => void) => () => void
    const primitive = k.internals.extend(
      defineTestPrimitive(k.kernel, new Map(), { sleepy: true }),
      [
        {
          name: 'late',
          slots: {
            root: {
              bind: (_: Element, part: any) => {
                watch = part.watchProps
                return cleanup
              },
            },
          },
        },
      ],
    )
    const instance = create(primitive)
    const unbind = bindPart(instance, 'root', document.createElement('button'))
    unbind.update({ label: 'sleeping' })
    expect(unbind.watching).toBe(false)
    instance.wake()
    expect(unbind.watching).toBe(false)
    let stopLast = () => {}
    const sets = vi.spyOn(globalThis, 'Set')
    const stop = watch(() => {
      seen.push('first')
      stop()
      stopLast = watch(() => seen.push('late'))
    })
    const stopSecond = watch(() => seen.push('second'))
    const allocations = sets.mock.calls.length
    sets.mockRestore()
    expect(allocations).toBe(1)
    unbind.update({ label: 'awake' })
    unbind.update({ label: 'next' })
    stopSecond()
    stopLast()
    expect(unbind.watching).toBe(true)
    unbind.update({ label: 'stopped' })
    expect(seen).toEqual(['first', 'second', 'second', 'late'])
    unbind()
    unbind()
    expect(cleanup).toHaveBeenCalledTimes(1)
  })

  it('calls the `watchProps` watchers when the renderer passes new props, until stopped', () => {
    const seen: unknown[] = []
    let stop = () => {}
    const primitive = k.internals.extend(defineTestPrimitive(k.kernel), [
      {
        name: 'props',
        slots: {
          root: {
            bind: (_: Element, part: any) => {
              stop = part.watchProps(() => seen.push(part.props.label))
            },
          },
        },
      },
    ])
    const instance = create(primitive)
    const element = document.createElement('button')
    document.body.append(element)
    const first = { label: 'a' }
    const unbind = bindPart(instance, 'root', element, first)
    unmounts.push(unbind)
    unbind.update(first)
    unbind.update({ label: 'b' })
    stop()
    unbind.update({ label: 'c' })
    expect(seen).toEqual(['b'])
  })

  describe('references', () => {
    it("keeps naming the id from props after a script changes the target's id", async () => {
      const instance = create(undefined, {})
      instance.api.setOpen(true)
      const popup = render(instance, 'popup', { props: { id: 'from-props' } })
      const trigger = render(instance, 'trigger')
      expect(trigger.element.getAttribute('aria-controls')).toBe('from-props')
      popup.element.id = 'changed-by-a-script'
      await new Promise((resolve) => setTimeout(resolve))
      instance.api.highlight(1)
      expect(instance.part('trigger').evaluate().attrs['aria-controls']).toBe('from-props')
      expect(trigger.element.getAttribute('aria-controls')).toBe('from-props')
    })
  })
})
