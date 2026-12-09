import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { defineConformancePrimitive } from '@hamur/ui-behavior-tests/primitive'
import { loadVue, TAGS } from './primitiveHarness'
import type { Loaded } from './primitiveHarness'

const SOURCE = readFileSync(
  resolve(dirname(fileURLToPath(import.meta.url)), '../src/primitive.ts'),
  'utf8',
)

describe('the Vue renderer source', () => {
  it('imports core, dom and Vue only', () => {
    const sources = [...SOURCE.matchAll(/from '([^']+)'/g)].map(([, source]) => source)
    expect(sources.filter((source) => !/^@hamur\/ui-(core|dom)\/|^vue$/.test(source))).toEqual([])
  })

  it('holds no Proxy and no FinalizationRegistry', () => {
    expect(SOURCE).not.toMatch(/\bnew Proxy\b|\bFinalizationRegistry\b/)
  })
})

// A popup rendered before the trigger that names it, as a server render orders them.
function linked(loaded: Loaded) {
  const { kernel, renderer, vue } = loaded
  const { definePrimitive, ref } = kernel
  const primitive = definePrimitive({
    name: 'linked',
    slots: (slot) => ({
      popup: slot({ attrs: { role: 'dialog' } }),
      trigger: slot({ attrs: { 'aria-controls': ref('popup') } }),
    }),
  })
  const Parts = renderer.createParts(primitive, {
    popup: 'div',
    trigger: 'button',
  }) as any
  const tree = () => vue.h(Parts.Root, null, () => [vue.h(Parts.Popup), vue.h(Parts.Trigger)])
  return { Parts, tree, vue }
}

describe('the Vue renderer', () => {
  let loaded: Loaded
  beforeAll(async () => {
    loaded = await loadVue()
  })
  afterEach(() => {
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const mount = async (node: (vue: Loaded['vue']) => any) => {
    const { vue } = loaded
    const container = document.createElement('div')
    document.body.append(container)
    const app = vue.createApp({ render: () => node(vue) })
    app.mount(container)
    await vue.nextTick()
    return { app, container, tick: () => vue.nextTick() }
  }
  const parts = () => {
    const primitive = defineConformancePrimitive(loaded.kernel)
    return { primitive, Parts: loaded.renderer.createParts(primitive, TAGS) as any }
  }
  const kept = (primitive: unknown) => {
    const events = { kept: 0, destroyed: 0 }
    const instances: { destroyed: boolean }[] = []
    const stop = loaded.kernel.watchInstances({
      kept: (instance) => {
        if (instance.primitive === primitive) {
          events.kept += 1
          instances.push(instance)
        }
      },
      destroyed: (instance) => {
        if (instance.primitive === primitive) events.destroyed += 1
      },
    })
    return { events, instances, stop }
  }

  describe('props from the descriptors', () => {
    it('declares each option with its type and default, and a controlled boolean with none', () => {
      const props = parts().Parts.Root.props
      expect(props.checked).toMatchObject({ type: Boolean, default: undefined })
      expect(Object.hasOwn(props.checked, 'default')).toBe(true)
      expect(props.defaultChecked).toMatchObject({ type: Boolean, default: undefined })
      expect(props.onCheckedChange).toMatchObject({ type: Function })
      expect(props.disabled).toMatchObject({ type: Boolean, default: false })
      expect(props.orientation).toMatchObject({ default: 'horizontal' })
      expect(parts().Parts.Item.props.partKey).toBeDefined()
    })

    it('leaves an absent controlled boolean uncontrolled', async () => {
      const { Parts } = parts()
      const onCheckedChange = vi.fn()
      const { tick, container } = await mount((v) => v.h(Parts.Root, { onCheckedChange }))
      const root = container.querySelector('[role="switch"]') as HTMLElement
      root.click()
      await tick()
      expect(onCheckedChange).toHaveBeenCalledTimes(1)
      expect(root.getAttribute('aria-checked')).toBe('true')
    })

    it('follows a controlled boolean, which a click only asks to change', async () => {
      const { Parts } = parts()
      const onCheckedChange = vi.fn()
      const checked = loaded.vue.shallowRef(false)
      const { tick, container } = await mount((v) =>
        v.h(Parts.Root, { checked: checked.value, onCheckedChange }),
      )
      const root = container.querySelector('[role="switch"]') as HTMLElement
      root.click()
      await tick()
      expect(onCheckedChange).toHaveBeenCalledTimes(1)
      expect(root.getAttribute('aria-checked')).toBe('false')
      checked.value = true
      await tick()
      expect(root.getAttribute('aria-checked')).toBe('true')
    })

    it('gives a change callback the value and the details of its source', async () => {
      const { Parts } = parts()
      const onCheckedChange = vi.fn()
      const { container } = await mount((v) => v.h(Parts.Root, { onCheckedChange }))
      ;(container.querySelector('[role="switch"]') as HTMLElement).click()
      expect(onCheckedChange).toHaveBeenCalledWith(
        true,
        expect.objectContaining({ source: 'user', reason: 'none' }),
      )
    })
  })

  describe('attributes', () => {
    it("keeps the author's attribute over the primitive's, and the author's id over the generated one", async () => {
      const { Parts } = parts()
      const { container } = await mount((v) =>
        v.h(Parts.Root, {
          role: 'button',
          'aria-checked': 'mixed',
          id: 'mine',
          'data-own': 'yes',
        }),
      )
      const root = container.firstElementChild!
      expect(root.getAttribute('role')).toBe('button')
      expect(root.getAttribute('aria-checked')).toBe('mixed')
      expect(root.id).toBe('mine')
      expect(root.getAttribute('data-own')).toBe('yes')
    })
  })

  describe('Vue idioms', () => {
    it("does not call a disabled pressable part's click, key, mouse down and pointer down handlers, and calls them once enabled", async () => {
      const { Parts } = parts()
      const calls: string[] = []
      const disabled = loaded.vue.shallowRef(true)
      const { tick, container } = await mount((v) =>
        v.h(Parts.Root, {
          disabled: disabled.value,
          onClick: () => calls.push('click'),
          onKeydown: () => calls.push('keydown'),
          onKeyup: () => calls.push('keyup'),
          onMousedown: () => calls.push('mousedown'),
          onPointerdown: () => calls.push('pointerdown'),
          onPointerup: () => calls.push('pointerup'),
          onClickCapture: () => calls.push('capture'),
        }),
      )
      const root = container.querySelector('[role="switch"]') as HTMLElement
      const dispatch = () => {
        root.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
        root.dispatchEvent(new KeyboardEvent('keyup', { key: 'a', bubbles: true }))
        root.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
        root.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
        root.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
        root.click()
      }
      dispatch()
      expect(calls).toEqual(['pointerup', 'capture'])
      calls.length = 0
      disabled.value = false
      await tick()
      dispatch()
      expect(calls).toEqual([
        'keydown',
        'keyup',
        'mousedown',
        'pointerdown',
        'pointerup',
        'capture',
        'click',
      ])
    })

    it('calls the `Once` listener of a change callback and of `update:key` the first time only', async () => {
      const { Parts } = parts()
      const change = vi.fn()
      const update = vi.fn()
      const { tick, container } = await mount((v) =>
        v.h(Parts.Root, { onCheckedChangeOnce: change, 'onUpdate:checkedOnce': update }),
      )
      const root = container.querySelector('[role="switch"]') as HTMLElement
      root.click()
      await tick()
      root.click()
      await tick()
      expect(change).toHaveBeenCalledTimes(1)
      expect(update).toHaveBeenCalledTimes(1)
      expect(update).toHaveBeenCalledWith(true)
      expect(root.getAttributeNames().filter((name) => /once/i.test(name))).toEqual([])
    })
  })

  describe('render', () => {
    it('gives the default slot the part state', async () => {
      const { Parts } = parts()
      const seen: unknown[] = []
      const { container, tick } = await mount((v) =>
        v.h(
          Parts.Root,
          { defaultChecked: true },
          {
            default: (slot: { state: unknown }) => {
              seen.push(slot.state)
              return 'inside'
            },
          },
        ),
      )
      expect(container.querySelector('[role="switch"]')!.textContent).toBe('inside')
      expect(seen[0]).toEqual({ checked: true, disabled: false, size: 0 })
      await tick()
    })

    it('gives a render function the props and the state, and keeps the children', async () => {
      const { Parts } = parts()
      const { container } = await mount((v) =>
        v.h(
          Parts.Root,
          {
            render: (props: Record<string, unknown>, state: { checked: boolean }) =>
              v.h('em', { ...props, 'data-state': String(state.checked) }),
          },
          () => 'child',
        ),
      )
      const root = container.querySelector('[role="switch"]')!
      expect(root.tagName).toBe('EM')
      expect(root.getAttribute('data-state')).toBe('false')
      expect(root.textContent).toBe('child')
    })

    it('keeps a render element with its own ref bound to the part', async () => {
      const { Parts } = parts()
      const { vue } = loaded
      const own = vue.shallowRef<HTMLElement | null>(null)
      const { container, tick } = await mount((v) =>
        v.h(Parts.Root, { render: v.h('b', { ref: own }) }),
      )
      const root = container.querySelector('[role="switch"]') as HTMLElement
      expect(own.value).toBe(root)
      root.click()
      await tick()
      expect(root.getAttribute('aria-checked')).toBe('true')
    })
  })

  describe('element options', () => {
    it('resolves a ref to an element, and follows it, for a root and for a part', async () => {
      const { kernel, renderer, vue } = loaded
      const anchored = kernel.definePrimitive({
        name: 'anchored',
        options: kernel.defineOptions({ anchor: kernel.opt.element() }),
        slots: (slot) => ({
          root: slot({
            attrs: { 'data-anchor': (_: unknown, options: any) => options.anchor?.tagName },
          }),
          mark: slot({
            props: kernel.defineOptions({ target: kernel.opt.element() }),
            attrs: {
              'data-target': (_: unknown, __: unknown, props: any) => props.target?.tagName,
            },
          }),
        }),
      })
      const Parts = renderer.createParts(anchored, { root: 'div', mark: 'i' }) as any
      const anchor = vue.shallowRef<HTMLElement | null>(null)
      const target = vue.shallowRef<HTMLElement | null>(null)
      const { container, tick } = await mount((v) =>
        v.h(Parts.Root, { anchor }, () => v.h(Parts.Mark, { target })),
      )
      const root = container.firstElementChild!
      const mark = root.firstElementChild!
      expect(root.hasAttribute('data-anchor')).toBe(false)
      expect(mark.hasAttribute('data-target')).toBe(false)
      anchor.value = document.createElement('section')
      target.value = document.createElement('article')
      await tick()
      expect(root.getAttribute('data-anchor')).toBe('SECTION')
      expect(mark.getAttribute('data-target')).toBe('ARTICLE')
    })
  })

  describe('lifecycle', () => {
    it('keeps one instance once mounted, and destroys it when its component unmounts', async () => {
      const { primitive, Parts } = parts()
      const { events, instances, stop } = kept(primitive)
      const { app, container } = await mount((v) => v.h(Parts.Root))
      const [instance] = instances
      expect(events).toEqual({ kept: 1, destroyed: 0 })
      expect(instance.destroyed).toBe(false)
      app.unmount()
      expect(instance.destroyed).toBe(true)
      expect(events).toEqual({ kept: 1, destroyed: 1 })
      stop()
      container.remove()
    })

    it("removes a part's listeners when its component unmounts", async () => {
      const { Parts } = parts()
      const { app, container } = await mount((v) => v.h(Parts.Root))
      const root = container.querySelector('[role="switch"]') as HTMLElement
      const removed = vi.spyOn(root, 'removeEventListener')
      app.unmount()
      expect(removed.mock.calls.map(([type]) => type)).toEqual(
        expect.arrayContaining(['click', 'keydown', 'keyup']),
      )
    })

    it('makes the instance of a server render for the server, and of a mount for the browser', async () => {
      const { renderer, vue, server } = loaded
      const { primitive } = parts()
      const Probe = vue.defineComponent({
        setup() {
          const instance = renderer.usePrimitive(primitive, () => ({}))
          return () => vue.h('i', instance.host.env)
        },
      })
      expect(await server.renderToString(vue.createSSRApp(Probe))).toBe('<i>server</i>')
      const { container } = await mount((v) => v.h(Probe))
      expect(container.textContent).toBe('browser')
    })

    it('throws when a part is rendered outside its root', () => {
      const { Parts } = parts()
      const { vue } = loaded
      const errors: unknown[] = []
      const app = vue.createApp({ render: () => vue.h(Parts.Trigger) })
      app.config.errorHandler = (error) => errors.push(error)
      app.mount(document.createElement('div'))
      expect(String(errors[0])).toContain(
        'Base UI: ConformanceRootContext is missing. Conformance parts must be placed within <Conformance.Root>.',
      )
    })
  })

  describe('server rendering', () => {
    it("writes the generated id and the reference to it in the server's HTML", async () => {
      const { tree, vue } = linked(loaded)
      const html = await loaded.server.renderToString(vue.createSSRApp({ render: tree }))
      const container = document.createElement('div')
      container.innerHTML = html
      const popup = container.querySelector('[role="dialog"]')!
      expect(popup.id).toMatch(/^\S+-popup$/)
      expect(container.querySelector('button')!.getAttribute('aria-controls')).toBe(popup.id)
    })

    it('hydrates the references with no warning', async () => {
      const { tree, vue } = linked(loaded)
      const container = document.createElement('div')
      container.innerHTML = await loaded.server.renderToString(vue.createSSRApp({ render: tree }))
      document.body.append(container)
      const errors = vi.spyOn(console, 'error')
      const warnings = vi.spyOn(console, 'warn')
      vue.createSSRApp({ render: tree }).mount(container)
      await vue.nextTick()
      expect(errors).not.toHaveBeenCalled()
      expect(warnings).not.toHaveBeenCalled()
      const popup = container.querySelector('[role="dialog"]')!
      expect(container.querySelector('button')!.getAttribute('aria-controls')).toBe(popup.id)
    })
  })

  describe('usePart', () => {
    it('renders a part written by hand inside a root made by usePrimitive', async () => {
      const { renderer, vue } = loaded
      const { primitive } = parts()
      const Mine = vue.defineComponent({
        inheritAttrs: false,
        setup(_, { attrs }) {
          const instance = renderer.usePrimitive(primitive, () => ({ defaultChecked: true }))
          const part = renderer.usePart(instance, 'root', 'p')
          return () => part({}, attrs)
        },
      })
      const { container } = await mount((v) => v.h(Mine, { 'data-mine': '1' }))
      const root = container.querySelector('[role="switch"]')!
      expect(root.tagName).toBe('P')
      expect(root.getAttribute('aria-checked')).toBe('true')
      expect(root.getAttribute('data-mine')).toBe('1')
    })
  })
})
