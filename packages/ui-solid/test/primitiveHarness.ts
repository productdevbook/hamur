import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import type { ViteDevServer } from 'vite'
import solid from '@solidjs/vite-plugin'
import { vi } from 'vitest'
import type {
  ConformancePrimitive,
  MountedTree,
  RendererHarness,
  Slot,
  TreeSpec,
} from '@hamur/ui-behavior-tests/primitive'

const HERE = dirname(fileURLToPath(import.meta.url))

/**
 * The kernel, the renderer and Solid, loaded again. Solid is loaded with them, so the renderer
 * and the tests share one copy of its graph.
 */
export async function loadSolid() {
  vi.resetModules()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const renderer = await import('../src/internals/primitive')
  const web = await import('@solidjs/web')
  const solidJs = await import('solid-js')
  const tree = await import('./fixtures/hydrate/primitiveTree')
  const apps = await import('./fixtures/hydrate/primitiveApps')
  return { kernel, renderer, web, solid: solidJs, tree, apps }
}

export type Loaded = Awaited<ReturnType<typeof loadSolid>>

/** Lets Solid's microtask flush and what it started settle. */
export async function settle(loaded: Loaded) {
  for (let round = 0; round < 3; round += 1) {
    loaded.solid.flush()
    await Promise.resolve()
  }
}

let server: ViteDevServer | undefined
/** Vite's SSR environment, which resolves the server builds of Solid (the `node` condition). */
export async function serverModule(): Promise<typeof import('./primitiveServer')> {
  server ??= await createServer({
    configFile: false,
    root: resolve(HERE, '..'),
    appType: 'custom',
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true },
    plugins: [solid({ ssr: true, include: ['**/test/fixtures/hydrate/**'] })],
  })
  return server.ssrLoadModule('/test/primitiveServer.ts') as never
}

export async function closeServer() {
  await server?.close()
  server = undefined
}

/** The conformance suite's harness over the Solid renderer. */
export async function createSolidHarness(): Promise<RendererHarness> {
  const loaded = await loadSolid()
  const { renderer, web, tree: built } = loaded
  const counts = new Map<string, number>()

  const view = (
    container: HTMLElement,
    dispose: () => void,
    setOptions: (options: Record<string, unknown>) => void,
    current: TreeSpec,
  ): MountedTree => {
    let options = current.options ?? {}
    return {
      container,
      renders: (slot: Slot, key?: number) =>
        counts.get(key === undefined ? slot : `${slot}:${key}`) ?? 0,
      async update(next) {
        options = { ...options, ...next }
        setOptions(options)
        await settle(loaded)
      },
      async act(fn) {
        fn()
        await settle(loaded)
      },
      async unmount() {
        dispose()
        await settle(loaded)
        container.remove()
      },
    }
  }
  const make = (primitive: ConformancePrimitive, tree: TreeSpec) => {
    const Parts = renderer.createParts(primitive, built.TAGS) as never
    return built.buildTree(Parts, tree, counts)
  }

  return {
    kernel: loaded.kernel,
    async mount(primitive, tree) {
      const container = document.createElement('div')
      document.body.append(container)
      const made = make(primitive, tree)
      const dispose = web.render(made.element as never, container)
      await settle(loaded)
      return view(container, dispose, made.setOptions, tree)
    },
    async renderToString(primitive, tree) {
      return (await serverModule()).renderOnServer(primitive, tree).html
    },
    async hydrate(container, primitive, tree) {
      const { script } = (await serverModule()).renderOnServer(primitive, tree)
      // oxlint-disable-next-line no-underscore-dangle
      delete (globalThis as { _$HY?: unknown })._$HY
      new Function(/<script[^>]*>([\s\S]*)<\/script>/.exec(script)![1])()
      const made = make(primitive, tree)
      const dispose = web.hydrate(made.element as never, container)
      await settle(loaded)
      return view(container, dispose, made.setOptions, tree)
    },
  }
}
