// Run by head.test.ts as `bun --conditions=browser`, so `solid-js` resolves to its client build; prints JSON.
import { Errored, createComponent, createRoot, createSignal } from "solid-js"
import { mounted } from "./mount.ts"
import type { JSX } from "@solidjs/web"
import { createHead } from "hamur/adapter"
import { AppContext, type AppState } from "../context.ts"
import { useHead } from "../index.ts"

const noop = () => {}
const log: string[] = []
const base = createHead()
const head = {
  ...base,
  apply: noop,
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
const settle = () => new Promise((resolve) => setTimeout(resolve, 10))

function inApp(children: () => JSX.Element): () => void {
  return createRoot((dispose) => {
    mounted(
      createComponent(AppContext, {
        value: () => ({ head }) as unknown as AppState,
        get children() {
          return children()
        },
      }),
    )
    return dispose
  })
}

const page = () => {
  useHead({ title: "Page" })
  return undefined
}
const layout = () => {
  useHead({ title: "Layout", meta: [{ name: "layout" }] })
  return createComponent(page, {})
}
const stopLayout = inApp(() => createComponent(layout, {}))
await settle()
const order = { title: titleNow(), live: liveEntries() }
stopLayout()
const afterDispose = { live: liveEntries(), title: titleNow() ?? null }

log.length = 0
const thrower = () => {
  useHead({ title: "Thrower" })
  throw new Error("boom")
}
const stopBoundary = inApp(() =>
  createComponent(Errored, {
    fallback: () => "failed",
    get children() {
      return createComponent(thrower, {})
    },
  }),
)
await settle()
const thrown = { live: liveEntries(), title: titleNow() ?? null }
stopBoundary()
const thrownGone = { live: liveEntries(), title: titleNow() ?? null }

log.length = 0
const [title, setTitle] = createSignal("one")
const stopPatch = inApp(() =>
  createComponent(() => {
    useHead(() => ({ title: title() }))
    return undefined
  }, {}),
)
await settle()
setTitle("two")
await settle()
const patched = titleNow()
stopPatch()
console.log(
  JSON.stringify({ order, afterDispose, thrown, thrownGone, patched, final: titleNow() ?? null, live: liveEntries() }),
)
