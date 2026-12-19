// Run by index.test.ts as `bun --conditions=browser`, so `solid-js` resolves to its client build: Solid renders into the fake DOM; prints JSON.
import { installFakeDom } from "../../../../tests/utils/fake-dom.ts"
import type { MdRoot } from "hamur/markdown"

installFakeDom()
let panels = 0
const panel = { default: () => `panel ${++panels}` }
const alert = Promise.withResolvers<{ default: () => string }>()
Bun.plugin({
  name: "document-files",
  setup(build) {
    build.module("#hamur/markdown-components", () => ({
      exports: { default: { panel: async () => panel, alert: () => alert.promise } },
      loader: "object",
    }))
  },
})
const { createComponent, createRoot, createSignal } = await import("solid-js")
const { insert } = await import("@solidjs/web")
const { MarkdownRenderer } = await import("../markdown.ts")

const settle = () => new Promise((resolve) => setTimeout(resolve, 10))
const container = document.createElement("div")
const [value, setValue] = createSignal<MdRoot>(["root", {}, ["panel", {}]])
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
await settle()
const seen = [container.textContent]
setValue(["root", {}, ["alert", {}]])
await settle()
seen.push(container.textContent)
alert.resolve({ default: () => "alert" })
await settle()
seen.push(container.textContent)
dispose()
console.log(JSON.stringify(seen))
