import { vi } from 'vitest'
import type {
  ConformancePrimitive,
  PartSpec,
  RendererHarness,
  Slot,
  TreeSpec,
} from '@hamur/ui-behavior-tests/primitive'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

export const TAGS = { root: 'span', item: 'span', trigger: 'button', popup: 'div' } as const

const handlerName = (type: string) =>
  ({ click: 'onClick', keydown: 'onKeyDown', keyup: 'onKeyUp' })[type] ??
  `on${type.charAt(0).toUpperCase()}${type.slice(1)}`

/**
 * The kernel, the renderer and React, loaded again. React is loaded with them, so the renderer
 * and the tests share one copy.
 */
export async function loadReact() {
  vi.resetModules()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const renderer = await import('../src/internals/primitive')
  const React = await import('react')
  const client = await import('react-dom/client')
  const server = await import('react-dom/server')
  return { kernel, renderer, React, client, server, act: React.act }
}

export type Loaded = Awaited<ReturnType<typeof loadReact>>

/** The conformance suite's harness over the React renderer. */
export async function createReactHarness(): Promise<RendererHarness> {
  const loaded = await loadReact()
  const { React, renderer, client, server, act } = loaded
  const h = React.createElement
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
    return h(
      Parts.Root,
      { ...tree.options, ...props('root', tree.root) },
      tree.items?.map((key) =>
        h(Parts.Item, { key, partKey: key, 'data-key': key, ...props('item', {}, key) }),
      ),
      tree.trigger ? h(Parts.Trigger, props('trigger', tree.trigger)) : null,
      tree.popup ? h(Parts.Popup, props('popup', tree.popup)) : null,
    )
  }

  const view = (
    container: HTMLElement,
    root: ReturnType<typeof client.createRoot>,
    primitive: ConformancePrimitive,
    tree: TreeSpec,
    counts: Map<string, number>,
  ) => {
    let current = tree
    return {
      container,
      renders: (slot: Slot, key?: number) =>
        counts.get(key === undefined ? slot : `${slot}:${key}`) ?? 0,
      async update(options: Record<string, unknown>) {
        current = { ...current, options: { ...current.options, ...options } }
        await act(async () => root.render(element(primitive, current, counts)))
      },
      async act(fn: () => void) {
        await act(async () => fn())
      },
      async unmount() {
        await act(async () => root.unmount())
        container.remove()
      },
    }
  }

  return {
    kernel: loaded.kernel,
    async mount(primitive, tree) {
      const container = document.createElement('div')
      document.body.append(container)
      const root = client.createRoot(container)
      const counts = new Map<string, number>()
      await act(async () => root.render(element(primitive, tree, counts)))
      return view(container, root, primitive, tree, counts)
    },
    async renderToString(primitive, tree) {
      return server.renderToString(element(primitive, tree, new Map()))
    },
    async hydrate(container, primitive, tree) {
      const counts = new Map<string, number>()
      let root!: ReturnType<typeof client.createRoot>
      await act(async () => {
        root = client.hydrateRoot(container, element(primitive, tree, counts))
      })
      return view(container, root, primitive, tree, counts)
    },
  }
}
