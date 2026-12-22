// Run by index.test.ts in its own process: a page's Island of another library's reference as the browser renders it, into the fake DOM; prints JSON.
import { installFakeDom } from "../../../../tests/utils/fake-dom.ts"

installFakeDom()
const { createElement } = await import("react")
const { badge, counter, islandReferences, toggle } = await import("../../../../tests/utils/island-reference.ts")
const { Island } = await import("../island.ts")
const entry = await import("../runtime/island.ts")

const Page = ({ which }: { which: string }) =>
  createElement(
    "div",
    null,
    createElement(Island, {
      component: which === "toggle" ? toggle : counter,
      props: { start: 1 },
      on: "visible",
      persist: "p",
    }),
    createElement(Island, { component: badge }),
  )

const { written, swapped, connects } = await islandReferences(entry, Page)
console.log(JSON.stringify({ written, swapped, connects }))
process.exit(0)
