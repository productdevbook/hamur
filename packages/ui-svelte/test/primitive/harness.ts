import { vi } from 'vitest'
import type {
  ConformancePrimitive,
  MountedTree,
  RendererHarness,
  Slot,
  TreeSpec,
} from '@hamur/ui-behavior-tests/primitive'

/**
 * The kernel, the renderer, the generated parts and Svelte, loaded again. The server copy
 * (`?bnssr`) of the fixture renders the HTML a server sends, from the same kernel.
 */
export async function createSvelteHarness(): Promise<RendererHarness> {
  vi.resetModules()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const svelte = await import('svelte')
  const { render } = await import('svelte/server')
  const client = await import('./conformance')
  const [server] = Object.values(
    await Promise.all(
      Object.values(
        import.meta.glob<typeof import('./conformance')>('./conformance.ts', { query: '?bnssr' }),
      ).map((load) => load()),
    ),
  )
  const { createModel } = await import('./model.svelte')
  const Fixture = (await import('./TreeFixture.svelte')).default
  const [ServerFixture] = await Promise.all(
    Object.values(
      import.meta.glob<{ default: any }>('./TreeFixture.svelte', { query: '?bnssr' }),
    ).map(async (load) => (await load()).default),
  )

  const settle = async () => {
    svelte.flushSync()
    await svelte.tick()
    await svelte.tick()
  }
  const view = (
    container: HTMLElement,
    app: Record<string, any>,
    model: { tree: TreeSpec },
    counts: Map<string, number>,
  ): MountedTree => ({
    container,
    renders: (slot: Slot, key?: number) =>
      counts.get(key === undefined ? slot : `${slot}:${key}`) ?? 0,
    async update(options) {
      model.tree = { ...model.tree, options: { ...model.tree.options, ...options } }
      await settle()
    },
    async act(fn) {
      fn()
      await settle()
    },
    async unmount() {
      svelte.unmount(app)
      container.remove()
    },
  })
  const use = (primitive: ConformancePrimitive) => {
    client.use(primitive)
    server.use(primitive)
  }

  return {
    kernel,
    async mount(primitive, tree) {
      use(primitive)
      const container = document.createElement('div')
      document.body.append(container)
      const model = createModel(tree)
      const counts = new Map<string, number>()
      const app = svelte.mount(Fixture, { target: container, props: { model, counts } })
      await settle()
      return view(container, app, model, counts)
    },
    async renderToString(primitive, tree) {
      use(primitive)
      const saved = new Map<string, PropertyDescriptor>()
      for (const key of ['window', 'document', 'requestAnimationFrame', 'cancelAnimationFrame']) {
        const descriptor = Object.getOwnPropertyDescriptor(globalThis, key)
        if (descriptor?.configurable) {
          saved.set(key, descriptor)
          delete (globalThis as Record<string, unknown>)[key]
        }
      }
      try {
        return render(ServerFixture, { props: { model: { tree }, counts: new Map() } }).body
      } finally {
        for (const [key, descriptor] of saved) Object.defineProperty(globalThis, key, descriptor)
      }
    },
    async hydrate(container, primitive, tree) {
      use(primitive)
      const model = createModel(tree)
      const counts = new Map<string, number>()
      const app = svelte.hydrate(Fixture, { target: container, props: { model, counts } })
      await settle()
      return view(container, app, model, counts)
    },
  }
}
