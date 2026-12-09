import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { defineConformancePrimitive } from '@hamur/ui-behavior-tests/primitive'
import { loadReact, TAGS } from './primitiveHarness'
import type { Loaded } from './primitiveHarness'

const SOURCE = readFileSync(
  resolve(dirname(fileURLToPath(import.meta.url)), '../src/internals/primitive.tsx'),
  'utf8',
)

/** The body of a top-level function of the renderer's source. */
function body(name: string) {
  const start = SOURCE.indexOf(`export function ${name}(`)
  const end = SOURCE.indexOf('\n}\n', start)
  return SOURCE.slice(start, end)
}

const key = (type: string, k: string) =>
  new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true })

/** The server's HTML in a detached container, with its parts. */
const parse = (html: string) => {
  const container = document.createElement('div')
  container.innerHTML = html
  const q = (selector: string) => container.querySelector(selector) as HTMLElement
  return {
    container,
    control: () => q('input'),
    label: () => q('label'),
    trigger: () => q('button'),
    popup: () => q('[role="dialog"]'),
    title: () => q('h2'),
  }
}

describe('the React renderer source', () => {
  it('calls at most 5 hooks per part, each effect and memo with a dependency list', () => {
    const part = body('usePart')
    const inside = part.slice(part.indexOf('{\n'))
    const hooks = [...inside.matchAll(/\b(?:React\.)?use[A-Z]\w*\(/g)]
    // A part of `createParts` adds its `useContext` to `usePart`'s hooks.
    expect(hooks.length + 1).toBeLessThanOrEqual(5)
    const effects = hooks.filter(([call]) => /useIsoLayoutEffect|useMemo|useEffect/.test(call))
    expect(effects.length).toBeGreaterThan(0)
    for (const call of effects) {
      let depth = 0
      let end = call.index!
      for (; end < inside.length; end += 1) {
        if (inside[end] === '(') depth += 1
        if (inside[end] === ')' && --depth === 0) break
      }
      expect(inside.slice(call.index, end).trimEnd()).toMatch(/\],?$/)
    }
  })

  it('holds no Proxy and no FinalizationRegistry', () => {
    expect(SOURCE).not.toMatch(/\bnew Proxy\b|\bFinalizationRegistry\b/)
  })
})

describe('the React renderer', () => {
  let loaded: Loaded
  beforeAll(async () => {
    loaded = await loadReact()
  })
  afterEach(() => {
    document.body.innerHTML = ''
  })

  const setup = () => {
    const { kernel, renderer, React, client, act } = loaded
    const primitive = defineConformancePrimitive(kernel)
    const Parts = renderer.createParts(primitive, TAGS) as any
    const events = { kept: 0, destroyed: 0 }
    const unwatch = kernel.watchInstances({
      kept: (instance) => {
        if (instance.primitive === primitive) events.kept += 1
      },
      destroyed: (instance) => {
        if (instance.primitive === primitive) events.destroyed += 1
      },
    })
    const container = document.createElement('div')
    document.body.append(container)
    const root = client.createRoot(container)
    const Probe = (props: Record<string, unknown>) => React.createElement(Parts.Root, props)
    const kernelInstances = new Set<unknown>()
    const unwatchAll = kernel.watchInstances({
      kept: (instance) => {
        if (instance.primitive === primitive) kernelInstances.add(instance)
      },
    })
    const switchElement = () => container.querySelector('[role="switch"]') as HTMLElement
    return {
      React,
      act,
      Probe,
      events,
      kernelInstances,
      switchElement,
      render: (node: React.ReactNode) => act(async () => root.render(node)),
      unmount: async () => {
        await act(async () => root.unmount())
        unwatch()
        unwatchAll()
      },
    }
  }

  it('keeps one instance under StrictMode, bound once, and destroys it on unmount', async () => {
    const view = setup()
    const onCheckedChange = vi.fn()
    await view.render(
      view.React.createElement(
        view.React.StrictMode,
        null,
        view.React.createElement(view.Probe, { onCheckedChange }),
      ),
    )
    expect(view.kernelInstances.size).toBe(1)
    const [instance] = view.kernelInstances as Set<{ destroyed: boolean }>
    expect(instance.destroyed).toBe(false)
    await view.act(async () => view.switchElement().click())
    expect(onCheckedChange).toHaveBeenCalledTimes(1)
    expect(view.switchElement().getAttribute('aria-checked')).toBe('true')
    expect(view.switchElement().getAttribute('data-platform')).toBe('browser')
    await view.unmount()
    expect(instance.destroyed).toBe(true)
    expect(view.events.kept - view.events.destroyed).toBe(0)
  })

  it('keeps its state through an <Activity> hidden and shown again', async () => {
    const view = setup()
    const onCheckedChange = vi.fn()
    const tree = (mode: 'visible' | 'hidden') =>
      view.React.createElement(
        view.React.Activity,
        { mode },
        view.React.createElement(view.Probe, { onCheckedChange }),
      )
    await view.render(tree('visible'))
    const [instance] = view.kernelInstances as Set<{ destroyed: boolean }>
    await view.act(async () => view.switchElement().click())
    expect(view.switchElement().getAttribute('aria-checked')).toBe('true')
    await view.render(tree('hidden'))
    expect(instance.destroyed).toBe(true)
    await view.render(tree('visible'))
    expect(view.kernelInstances.size).toBe(1)
    expect(instance.destroyed).toBe(false)
    expect(view.switchElement().getAttribute('aria-checked')).toBe('true')
    await view.act(async () => view.switchElement().click())
    expect(onCheckedChange).toHaveBeenCalledTimes(2)
    expect(view.switchElement().getAttribute('aria-checked')).toBe('false')
    await view.unmount()
  })

  it('keeps its state through a Suspense boundary that suspends again and resolves', async () => {
    const view = setup()
    const { React } = view
    const gate = { promise: undefined as Promise<void> | undefined, resolve: () => {} }
    const Gate = () => {
      if (gate.promise) React.use(gate.promise)
      return null
    }
    const tree = React.createElement(
      React.Suspense,
      { fallback: 'loading' },
      React.createElement(view.Probe),
      React.createElement(Gate),
    )
    await view.render(tree)
    await view.act(async () => view.switchElement().click())
    gate.promise = new Promise<void>((done) => {
      gate.resolve = done
    })
    await view.act(async () => view.render(React.createElement(React.Fragment, null, tree)))
    await view.act(async () => {
      gate.resolve()
      await gate.promise
    })
    expect(view.switchElement().getAttribute('aria-checked')).toBe('true')
    await view.act(async () => view.switchElement().click())
    expect(view.switchElement().getAttribute('aria-checked')).toBe('false')
    await view.unmount()
  })

  const define = () => {
    const { definePrimitive, defineOptions, opt, ref } = loaded.kernel
    return definePrimitive({
      name: 'references',
      options: defineOptions({ open: opt.boolean({ default: true }) }),
      state: () => ({ entered: 0 }),
      api: (context) => ({ enter: () => context.set('entered', context.state.entered + 1) }),
      slots: (slot) => ({
        control: slot({ attrs: {} }),
        label: slot({ attrs: { for: ref('control') } }),
        trigger: slot({
          attrs: { 'aria-controls': ref('popup') },
          on: { mouseenter: (_, { api }) => api.enter() },
        }),
        popup: slot({
          present: (_, options) => options.open,
          attrs: { role: 'dialog', 'aria-labelledby': ref('title') },
        }),
        title: slot({ attrs: {} }),
      }),
    })
  }
  const tags = {
    control: 'input',
    label: 'label',
    trigger: 'button',
    popup: 'div',
    title: 'h2',
  }
  type Tree = { open?: boolean; title?: boolean; ids?: Record<string, string> }
  const tree = (Parts: any, { open = true, title = true, ids = {} }: Tree = {}) => {
    const h = loaded.React.createElement
    return h(
      Parts.Root,
      { open },
      h(Parts.Control, { id: ids.control }),
      h(Parts.Label, { id: ids.label }),
      h(Parts.Trigger, { id: ids.trigger }),
      h(Parts.Popup, { id: ids.popup }, title ? h(Parts.Title, { id: ids.title }) : null),
    )
  }
  const serverHtml = (Parts: any, spec?: Tree) => loaded.server.renderToString(tree(Parts, spec))

  describe('references on the server', () => {
    it("names each target's id in the server's HTML, rendered before or after its referrer", () => {
      const Parts = loaded.renderer.createParts(define(), tags) as any
      const view = parse(serverHtml(Parts))
      expect(view.control().id).not.toBe('')
      expect(view.label().getAttribute('for')).toBe(view.control().id)
      expect(view.popup().id).not.toBe('')
      expect(view.trigger().getAttribute('aria-controls')).toBe(view.popup().id)
      expect(view.title().id).not.toBe('')
      expect(view.popup().getAttribute('aria-labelledby')).toBe(view.title().id)
    })

    it("names nothing in the server's HTML for an absent target", () => {
      const Parts = loaded.renderer.createParts(define(), tags) as any
      const view = parse(serverHtml(Parts, { open: false }))
      expect(view.popup()).toBe(null)
      expect(view.trigger().hasAttribute('aria-controls')).toBe(false)
    })

    it("names the author's id of a target rendered before its referrer in the server's HTML", () => {
      const Parts = loaded.renderer.createParts(define(), tags) as any
      const view = parse(serverHtml(Parts, { ids: { control: 'my-control' } }))
      expect(view.control().id).toBe('my-control')
      expect(view.label().getAttribute('for')).toBe('my-control')
    })

    it.each([
      { name: 'every target rendered', spec: {} },
      {
        name: "an author's id on a target rendered after its referrer",
        spec: { ids: { popup: 'my-popup' } },
      },
      { name: 'a target that is never rendered', spec: { title: false } },
    ])(
      'hydrates with no warning, the references then naming the rendered ids: $name',
      async ({ spec }) => {
        const Parts = loaded.renderer.createParts(define(), tags) as any
        const view = parse(serverHtml(Parts, spec))
        document.body.append(view.container)
        const trigger = view.trigger()
        const errors = vi.spyOn(console, 'error')
        const warnings = vi.spyOn(console, 'warn')
        let root!: ReturnType<typeof loaded.client.hydrateRoot>
        await loaded.act(async () => {
          root = loaded.client.hydrateRoot(view.container, tree(Parts, spec))
        })
        expect(errors).not.toHaveBeenCalled()
        expect(warnings).not.toHaveBeenCalled()
        expect(view.trigger()).toBe(trigger)
        expect(view.label().getAttribute('for')).toBe(view.control().id)
        expect(view.trigger().getAttribute('aria-controls')).toBe(view.popup().id)
        expect(view.popup().getAttribute('aria-labelledby')).toBe(view.title()?.id ?? null)
        await loaded.act(async () => root.unmount())
        errors.mockRestore()
        warnings.mockRestore()
      },
    )
  })

  const mount = async (props: Record<string, unknown>) => {
    const view = setup()
    await view.render(view.React.createElement(view.Probe, props))
    const [instance] = view.kernelInstances as Set<any>
    return { ...view, instance }
  }

  describe("the user's handlers", () => {
    it.each([
      { name: 'a click', type: 'onClick', fire: (el: HTMLElement) => el.click() },
      {
        name: 'Enter',
        type: 'onKeyDown',
        fire: (el: HTMLElement) =>
          el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })),
      },
    ])("get React's event on $name, before the press", async ({ type, fire }) => {
      const seen: unknown[] = []
      const view = await mount({
        [type]: (event: any) =>
          seen.push([
            typeof event.isPropagationStopped,
            event.nativeEvent instanceof Event,
            view.instance.state.checked,
          ]),
      })
      await view.act(async () => fire(view.switchElement()))
      expect(seen).toEqual([['function', true, false]])
      expect(view.switchElement().getAttribute('aria-checked')).toBe('true')
      await view.unmount()
    })

    it("skip the press with preventBaseUIHandler() on React's event", async () => {
      const seen: unknown[] = []
      const view = await mount({
        onClick: (event: any) => {
          seen.push(typeof event.isPropagationStopped, typeof event.preventBaseUIHandler)
          event.preventBaseUIHandler()
        },
      })
      await view.act(async () => view.switchElement().click())
      expect(seen).toEqual(['function', 'function'])
      expect(view.switchElement().getAttribute('aria-checked')).toBe('false')
      await view.unmount()
    })

    it("get React's event first on a type React delivers before the element, then ours, which preventBaseUIHandler() skips", async () => {
      const primitive = define()
      const Parts = loaded.renderer.createParts(primitive, tags) as any
      const container = document.createElement('div')
      document.body.append(container)
      const root = loaded.client.createRoot(container)
      const instances: any[] = []
      const unwatch = loaded.kernel.watchInstances({
        kept: (made) => {
          if (made.primitive === primitive) instances.push(made)
        },
      })
      const seen: unknown[] = []
      const skip = { current: false }
      const onMouseEnter = (event: any) => {
        seen.push([typeof event.isPropagationStopped, instances[0].state.entered])
        if (skip.current) event.preventBaseUIHandler()
      }
      const h = loaded.React.createElement
      await loaded.act(async () =>
        root.render(h(Parts.Root, null, h(Parts.Trigger, { onMouseEnter }))),
      )
      unwatch()
      const trigger = container.querySelector('button')!
      const enter = () => {
        trigger.dispatchEvent(
          new MouseEvent('mouseover', { bubbles: true, relatedTarget: document.body }),
        )
        trigger.dispatchEvent(new MouseEvent('mouseenter', { relatedTarget: document.body }))
        trigger.dispatchEvent(
          new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body }),
        )
        trigger.dispatchEvent(new MouseEvent('mouseleave', { relatedTarget: document.body }))
      }
      await loaded.act(async () => enter())
      expect(seen).toEqual([['function', 0]])
      expect(instances[0].state.entered).toBe(1)
      skip.current = true
      await loaded.act(async () => enter())
      expect(seen).toEqual([
        ['function', 0],
        ['function', 1],
      ])
      expect(instances[0].state.entered).toBe(1)
      await loaded.act(async () => root.unmount())
    })

    it("get React's event before the slot's own `on` handler, which preventBaseUIHandler() skips", async () => {
      const seen: unknown[] = []
      const skip = { current: false }
      const view = await mount({
        onKeyDown: (event: any) => {
          seen.push([typeof event.isPropagationStopped, view.instance.state.highlighted.value])
          if (skip.current) event.preventBaseUIHandler()
        },
      })
      const home = () =>
        view
          .switchElement()
          .dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }))
      skip.current = true
      await view.act(async () => home())
      expect(view.instance.state.highlighted.value).toBe(undefined)
      skip.current = false
      await view.act(async () => home())
      expect(seen).toEqual([
        ['function', undefined],
        ['function', undefined],
      ])
      expect(view.instance.state.highlighted.value).toBe(0)
      await view.unmount()
    })
  })

  describe('a disabled pressable part', () => {
    const HELD = ['onClick', 'onKeyDown', 'onKeyUp', 'onMouseDown', 'onPointerDown']
    const RUN = ['onClickCapture', 'onKeyDownCapture', 'onPointerUp', 'onMouseEnter']
    const press = async (disabled: boolean) => {
      const seen: string[] = []
      const props: Record<string, unknown> = { disabled }
      for (const name of [...HELD, ...RUN]) props[name] = () => seen.push(name)
      const view = await mount(props)
      const el = view.switchElement()
      const fire = (event: Event) => view.act(async () => void el.dispatchEvent(event))
      await fire(new MouseEvent('mouseover', { bubbles: true, relatedTarget: document.body }))
      await fire(new MouseEvent('pointerdown', { bubbles: true }))
      await fire(new MouseEvent('mousedown', { bubbles: true }))
      await fire(new MouseEvent('pointerup', { bubbles: true }))
      const enter = key('keydown', 'Enter')
      await fire(enter)
      await fire(key('keyup', 'Enter'))
      await view.unmount()
      return { seen, enterPrevented: enter.defaultPrevented }
    }

    it("does not call the author's click, key and down handlers, nor activate on Enter", async () => {
      const { seen, enterPrevented } = await press(true)
      expect(seen).toEqual(['onMouseEnter', 'onPointerUp', 'onKeyDownCapture'])
      expect(enterPrevented).toBe(false)
    })

    it('calls them all on the same part enabled, Enter clicking it', async () => {
      const { seen, enterPrevented } = await press(false)
      expect(seen).toEqual([
        'onMouseEnter',
        'onPointerDown',
        'onMouseDown',
        'onPointerUp',
        'onKeyDownCapture',
        'onKeyDown',
        'onClickCapture',
        'onClick',
        'onKeyUp',
      ])
      expect(enterPrevented).toBe(true)
    })
  })

  describe('a `render` element', () => {
    it("wins over the part's props and runs its handler first, whose preventBaseUIHandler() skips the part's", async () => {
      const seen: string[] = []
      const skip = { current: false }
      const h = loaded.React.createElement
      const view = await mount({
        title: 'part',
        style: { color: 'red', margin: '1px' },
        onClick: () => seen.push('part'),
        render: h('em', {
          title: 'element',
          style: { color: 'blue' },
          onClick: (event: any) => {
            seen.push('element')
            if (skip.current) event.preventBaseUIHandler()
          },
        }),
      })
      const el = view.switchElement()
      expect(el.title).toBe('element')
      expect(el.style.color).toBe('blue')
      expect(el.style.margin).toBe('1px')
      await view.act(async () => el.click())
      expect(seen).toEqual(['element', 'part'])
      expect(el.getAttribute('aria-checked')).toBe('true')
      skip.current = true
      await view.act(async () => el.click())
      expect(seen).toEqual(['element', 'part', 'element'])
      expect(el.getAttribute('aria-checked')).toBe('true')
      await view.unmount()
    })
  })

  it('throws when a part is rendered outside its root', async () => {
    const { kernel, renderer, React } = loaded
    const Parts = renderer.createParts(defineConformancePrimitive(kernel), TAGS) as any
    const { renderToString } = loaded.server
    expect(() => renderToString(React.createElement(Parts.Trigger))).toThrow(
      'Base UI: ConformanceRootContext is missing. Conformance parts must be placed within <Conformance.Root>.',
    )
  })
})
