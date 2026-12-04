// Run by index.test.ts as `bun --conditions=browser`, so `solid-js` resolves to its client build; prints JSON.
import { createComponent, createRoot, createSignal, flush, onCleanup } from "solid-js"
import { mounted } from "./mount.ts"
import { Root, type AppState } from "../context.ts"

const log: string[] = []
function Page() {
  log.push("create")
  onCleanup(() => void log.push("destroy"))
  return undefined
}
const entry = (key?: string) => ({ id: "page", component: Page, ...(key === undefined ? {} : { key }) })
const [components, setComponents] = createSignal([entry("a")])
const dispose = createRoot((dispose) => {
  mounted(createComponent(Root, { state: () => ({ components: components() }) as unknown as AppState }))
  return dispose
})
flush()
const steps: Array<[string, string[]]> = [["mounted", [...log]]]
for (const [name, next] of [
  ["same key", entry("a")],
  ["new key", entry("b")],
  ["no key", entry()],
  ["no key again", entry()],
] as const) {
  log.length = 0
  setComponents([next])
  flush()
  steps.push([name, [...log].sort()])
}
dispose()
console.log(JSON.stringify(steps))
