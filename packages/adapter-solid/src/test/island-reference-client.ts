// Run by index.test.ts as `bun --conditions=browser`: a page's Island of another library's reference as the browser renders it, into the fake DOM; prints JSON.
import { installFakeDom } from "../../../../tests/utils/fake-dom.ts"

installFakeDom()
const { createComponent } = await import("solid-js")
const { badge, counter, islandReferences } = await import("../../../../tests/utils/island-reference.ts")
const { Island } = await import("../island.ts")
const entry = await import("../runtime/island.ts")

const Page = () => [
  createComponent(Island, { component: counter, props: { start: 1 }, on: "visible", persist: "p" }),
  createComponent(Island, { component: badge }),
]

const { written, connects } = await islandReferences(entry, Page, { swap: false })
console.log(JSON.stringify({ written, connects }))
process.exit(0)
