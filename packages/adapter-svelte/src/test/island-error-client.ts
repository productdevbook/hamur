// Run by index.test.ts as `bun --conditions=browser`, so `svelte` resolves to its client runtime: an island that throws as it mounts; prints JSON.
import { compileSvelte, compileSvelteModule } from "../plugin.ts"
import { target } from "./fake-dom.ts"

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

const logged: string[] = []
Object.defineProperty(globalThis, "reportError", {
  configurable: true,
  writable: true,
  value: (error: Error) => void logged.push(error.message),
})
const { createAppContext, createHead, createState } = await import("hamur/adapter")
const { mountIsland } = await import("../runtime/island.ts")
const { default: Thrower } = await import("./Thrower.svelte")
type Context = Parameters<typeof mountIsland>[3]

const app = createAppContext({ state: createState(), config: { public: {} }, head: createHead() })
const reports: unknown[] = []
app.hooks.hook("app:error", (error, info) => void reports.push({ ...info, message: error.message }))
const el = Object.assign(target, {
  getAttribute: (name: string) => (name === "component" ? "#hamur-chunk/islands/Thrower" : null),
  replaceChildren: (...nodes: (typeof target)[]) => {
    for (const node of [...target.childNodes]) node.remove()
    target.append(...nodes)
  },
})
const route = { name: "", path: "/", fullPath: "/", params: {}, query: {}, search: {}, hash: "", meta: {}, matched: [] }
mountIsland(el as never, Thrower, {}, { app, route, baseURL: "/", idPrefix: "i0", slots: {} } as unknown as Context)
await new Promise((resolve) => setTimeout(resolve, 50))
console.log(JSON.stringify({ reports, logged }))
