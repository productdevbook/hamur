// Run by index.test.ts as `bun --conditions=browser`, so `svelte` resolves to its client runtime; prints JSON.
import { createAsyncData } from "hamur/adapter"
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

const { flushSync, mount, unmount } = await import("svelte")
const { flag } = await import("./rekey-root.svelte.ts")
const { default: Reader } = await import("./Reader.svelte")

const settle = async () => {
  for (let i = 0; i < 3; i++) await new Promise((resolve) => setTimeout(resolve, 0))
  flushSync()
}

const asyncData = createAsyncData()
const show = flag(true)
const seen: string[] = []
const calls: string[] = []
const app = mount(Reader as never, { target: target as never, props: { app: { asyncData }, show, seen, calls } })
await settle()
const steps: Record<string, unknown> = { shown: seen.at(-1) }
show.value = false
await settle()
steps.hidden = asyncData.get("reader")?.status ?? "purged"
show.value = true
await settle()
steps.again = seen.at(-1)
steps.calls = calls.length
unmount(app)
await settle()
steps.destroyed = asyncData.has("reader")
console.log(JSON.stringify(steps))
