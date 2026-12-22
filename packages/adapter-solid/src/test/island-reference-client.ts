// Run by index.test.ts as `bun --conditions=browser`: a page's Island of another library's reference as the browser renders it, into the fake DOM; prints JSON.
import { installFakeDom } from "../../../../tests/utils/fake-dom.ts"

installFakeDom()
const { createComponent } = await import("solid-js")
const { badge, counter, islandReferences, toggle } = await import("../../../../tests/utils/island-reference.ts")
const { Island } = await import("../island.ts")
const entry = await import("../runtime/island.ts")

const Page = (props: { which: string }) => [
  createComponent(Island, {
    get component() {
      return props.which === "toggle" ? toggle : counter
    },
    props: { start: 1 },
    on: "visible" as const,
    persist: "p",
  }),
  createComponent(Island, { component: badge }),
]

const { written, swapped, connects } = await islandReferences(entry, Page)
console.log(JSON.stringify({ written, swapped, connects }))
process.exit(0)
