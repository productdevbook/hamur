// Run by head.test.ts as `bun --conditions=browser`, so `svelte` resolves to its client runtime; prints JSON.
import { createHead } from "hamur/adapter"
import { compileSvelte, compileSvelteModule } from "../plugin.ts"

Object.assign(globalThis, { document: {} })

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

const { flushSync } = await import("svelte")
const { root, slugState } = await import("./rekey-root.svelte.ts")
type Mount = (anchor: null, props: object) => void
const { default: Layout } = (await import("./HeadLayout.svelte")) as unknown as { default: Mount }
const { default: Page } = (await import("./HeadPage.svelte")) as unknown as { default: Mount }
const { default: Fail } = (await import("./HeadFail.svelte")) as unknown as { default: Mount }

const log: string[] = []
const base = createHead()
const head = {
  ...base,
  apply() {},
  push(input: Parameters<typeof base.push>[0]) {
    const entry = base.push(input)
    log.push("push")
    return {
      patch: entry.patch,
      dispose() {
        log.push("dispose")
        entry.dispose()
      },
    }
  },
}
const liveEntries = () =>
  log.filter((entry) => entry === "push").length - log.filter((entry) => entry === "dispose").length
const titleNow = () => /<title>(.*?)<\/title>/.exec(base.render().head.join(""))?.[1]
const settle = async () => {
  for (let i = 0; i < 3; i++) await new Promise((resolve) => setTimeout(resolve, 0))
  flushSync()
}

const title = slugState("Page")
const stopLayout = root(() => {
  Layout(null, { head })
  Page(null, { head, title })
})
await settle()
const order = { title: titleNow(), live: liveEntries() }
title.value = "Changed"
await settle()
const patched = titleNow()
stopLayout()
await settle()
const afterDispose = { live: liveEntries(), title: titleNow() ?? null }

log.length = 0
let caught = ""
try {
  root(() => Fail(null, { head }))
} catch (error) {
  caught = (error as Error).message.split("\n")[0]!
}
await settle()
const thrown = { caught, live: liveEntries(), title: titleNow() ?? null }
console.log(JSON.stringify({ order, patched, afterDispose, thrown }))
