import { vi } from 'vitest'
import type {
  ConformancePrimitive,
  PartSpec,
  RendererHarness,
  Slot,
  TreeSpec,
} from '@hamur/ui-behavior-tests/primitive'

export const TAGS = { root: 'span', item: 'span', trigger: 'button', popup: 'div' } as const

const handlerName = (type: string) => `on${type.charAt(0).toUpperCase()}${type.slice(1)}`

/**
 * The kernel, the renderer and Vue, loaded again. Vue is loaded with them, so the renderer and
 * the tests share one copy.
 */
export async function loadVue() {
  vi.resetModules()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const renderer = await import('../src/primitive')
  const vue = await import('vue')
  const server = await import('vue/server-renderer')
  return { kernel, renderer, vue, server }
}

export type Loaded = Awaited<ReturnType<typeof loadVue>>

/** The conformance suite's harness over the Vue renderer. */
export async function createVueHarness(): Promise<RendererHarness> {
  const loaded = await loadVue()
  const { renderer, vue, server } = loaded
  const { h, createApp, createSSRApp, nextTick, shallowRef } = vue
  const made = new WeakMap<ConformancePrimitive, any>()
  const partsOf = (primitive: ConformancePrimitive) => {
    if (!made.has(primitive)) made.set(primitive, renderer.createParts(primitive, TAGS))
    return made.get(primitive)
  }

  const element = (
    primitive: ConformancePrimitive,
    tree: TreeSpec,
    counts: Map<string, number>,
  ) => {
    const Parts = partsOf(primitive)
    const props = (slot: Slot, spec: PartSpec = {}, key?: number) => {
      const name = key === undefined ? slot : `${slot}:${key}`
      const result: Record<string, unknown> = {
        ...spec.props,
        className: (state: unknown) => {
          counts.set(name, (counts.get(name) ?? 0) + 1)
          return spec.className?.(state)
        },
      }
      for (const [type, handler] of Object.entries(spec.on ?? {})) {
        result[handlerName(type)] = handler
      }
      if (spec.render) {
        const own: Record<string, unknown> = { ...spec.render.attrs }
        for (const [type, handler] of Object.entries(spec.render.on ?? {})) {
          own[handlerName(type)] = handler
        }
        result.render = h(spec.render.tag, own)
      }
      if (spec.renderItem !== undefined) {
        result.render = h(Parts.Item, { partKey: spec.renderItem, 'data-key': spec.renderItem })
      }
      return result
    }
    const items = (tree.items ?? []).map((key) => ({
      key,
      partKey: key,
      'data-key': key,
      ...props('item', {}, key),
    }))
    const trigger = tree.trigger && props('trigger', tree.trigger)
    const popup = tree.popup && props('popup', tree.popup)
    return h(Parts.Root, { ...tree.options, ...props('root', tree.root) }, () => [
      ...items.map((item) => h(Parts.Item, item)),
      trigger ? h(Parts.Trigger, trigger) : null,
      popup ? h(Parts.Popup, popup) : null,
    ])
  }

  const view = (
    container: HTMLElement,
    app: ReturnType<typeof createApp>,
    current: { value: TreeSpec },
  ) => {
    const counts = counted.get(container)!
    return {
      container,
      renders: (slot: Slot, key?: number) =>
        counts.get(key === undefined ? slot : `${slot}:${key}`) ?? 0,
      async update(options: Record<string, unknown>) {
        current.value = { ...current.value, options: { ...current.value.options, ...options } }
        await nextTick()
      },
      async act(fn: () => void) {
        fn()
        await nextTick()
      },
      async unmount() {
        app.unmount()
        container.remove()
      },
    }
  }

  const counted = new WeakMap<HTMLElement, Map<string, number>>()
  const application = (
    make: typeof createApp,
    primitive: ConformancePrimitive,
    tree: TreeSpec,
    counts: Map<string, number>,
  ) => {
    const current = shallowRef(tree)
    const app = make({ render: () => element(primitive, current.value, counts) })
    return { app, current }
  }

  return {
    kernel: loaded.kernel,
    async mount(primitive, tree) {
      const container = document.createElement('div')
      document.body.append(container)
      const counts = new Map<string, number>()
      counted.set(container, counts)
      const { app, current } = application(createApp, primitive, tree, counts)
      app.mount(container)
      await nextTick()
      return view(container, app, current)
    },
    async renderToString(primitive, tree) {
      return server.renderToString(application(createSSRApp, primitive, tree, new Map()).app)
    },
    async hydrate(container, primitive, tree) {
      const counts = new Map<string, number>()
      counted.set(container, counts)
      const { app, current } = application(createSSRApp, primitive, tree, counts)
      app.mount(container)
      await nextTick()
      return view(container, app, current)
    },
  }
}
