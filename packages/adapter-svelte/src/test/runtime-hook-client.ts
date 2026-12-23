// Run by runtime-hook.test.ts as `bun --conditions=browser`, so `svelte` resolves to its client runtime; prints JSON.
import { compileSvelte, compileSvelteModule } from "../plugin.ts"
import { target } from "./fake-dom.ts"

Object.assign(globalThis, { window: {} })

Bun.plugin({
  name: "hamur-svelte-client-test",
  setup(build) {
    build.onLoad({ filter: /adapter-svelte[\\/]src[\\/].*\.svelte\.ts$/, namespace: "file" }, async ({ path }) => ({
      contents: compileSvelteModule(path, await Bun.file(path).text(), "client"),
      loader: "js",
    }))
    build.onLoad({ filter: /adapter-svelte[\\/]src[\\/].*\.svelte$/, namespace: "file" }, async ({ path }) => ({
      contents: compileSvelte(path, await Bun.file(path).text(), "client").code,
      loader: "js",
    }))
  },
})

const { flushSync, mount, unmount } = await import("svelte")
const { default: RuntimeHook } = await import("./RuntimeHook.svelte")
const { createAppContext, createHead, createState } = await import("hamur/adapter")

const realSetTimeout = globalThis.setTimeout
const wait = async (ms: number) => {
  await new Promise((resolve) => realSetTimeout(resolve, ms))
  flushSync()
}
const errors: string[] = []
console.error = (value: unknown) => void errors.push(value instanceof Error ? value.message : String(value))

const app = createAppContext({ state: createState(), config: { public: {} }, head: createHead() })
const route = { name: "index" } as never
const order: string[] = []
let ready = 0
const mounted = mount(RuntimeHook as never, {
  target: target as never,
  props: { app, order, ready: () => void ready++ },
})
await wait(20)
const readyBefore = ready
await app.hooks.callHook("app:mounted", app)
await app.hooks.callHook("app:mounted", app)
await wait(30)
await app.hooks.callHook("page:data", { route, data: { index: { post: { id: 1 } } } })
await app.hooks.callHook("page:finish", route)
const whileMounted = [...order]
unmount(mounted)
await wait(20)
await app.hooks.callHook("page:data", { route, data: { index: { post: { id: 2 } } } })
await app.hooks.callHook("page:finish", route)
console.log(JSON.stringify({ readyBefore, ready, whileMounted, order, errors }))
