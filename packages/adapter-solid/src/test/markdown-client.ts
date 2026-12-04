// Run by index.test.ts as `bun --conditions=browser`, so `solid-js` resolves to its client build: Solid renders into the fake DOM; prints JSON.
import { installFakeDom } from "../../../../tests/utils/fake-dom.ts"

installFakeDom()
const { createComponent, createRoot, createSignal } = await import("solid-js")
const { insert } = await import("@solidjs/web")
const { MarkdownRenderer } = await import("../index.ts")
type Value = Parameters<typeof MarkdownRenderer>[0]["value"]

const settle = () => new Promise((resolve) => setTimeout(resolve, 10))
const container = document.createElement("div")
const [value, setValue] = createSignal<Value>(["root", {}, ["h1", {}, "One"]])
const dispose = createRoot((dispose) => {
  insert(container, () =>
    createComponent(MarkdownRenderer, {
      get value() {
        return value()
      },
    }),
  )
  return dispose
})
const seen = [container.textContent]
setValue(["root", {}, ["h1", {}, "Two"]])
await settle()
seen.push(container.textContent)
dispose()
console.log(JSON.stringify(seen))
