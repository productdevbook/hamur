// Run by index.test.ts as `bun --conditions=browser`, so `solid-js` resolves to its client build; prints JSON.
import { createComponent, createEffect, createRoot, createSignal, flush } from "solid-js"
import { mounted } from "./mount.ts"
import { Root, type AppState } from "../context.ts"
import { Outlet, useLayoutSegments } from "../index.ts"

const log: string[] = []
const level = (label: string, below: boolean) =>
  function Level() {
    const segments = useLayoutSegments()
    createEffect(
      () => `${label}=${segments().join("/")}`,
      (value) => void log.push(value),
    )
    return below ? createComponent(Outlet, {}) : undefined
  }
const components = [
  { id: "layout:default", component: level("layout", true) },
  { id: "blog", component: level("blog", true) },
  { id: "blog-slug", component: level("post", false) },
]
const matched = [
  { name: "blog", path: "/blog", meta: {} },
  { name: "blog-slug", path: "/blog/:slug", meta: {} },
]
const [path, setPath] = createSignal("/blog/hello")
const dispose = createRoot((dispose) => {
  mounted(
    createComponent(Root, { state: () => ({ components, route: { path: path(), matched } }) as unknown as AppState }),
  )
  return dispose
})
flush()
const steps: Array<[string, string[]]> = [["mounted", [...log].sort()]]
log.length = 0
setPath("/blog/other")
flush()
steps.push(["navigated", [...log].sort()])
dispose()
console.log(JSON.stringify(steps))
