// Run by index.test.ts in its own process: a page's Island of another library's reference as the browser renders it, into the fake DOM; prints JSON.
import { installFakeDom } from "../../../../tests/utils/fake-dom.ts"

installFakeDom()
// Vue prints its `<Suspense>` notice with console.info, into the JSON on stdout.
console.info = () => {}
const { h } = await import("vue")
const { badge, counter, islandReferences, toggle } = await import("../../../../tests/utils/island-reference.ts")
const { Island } = await import("../island.ts")
const entry = await import("../runtime/island.ts")

const Page = {
  props: ["which"],
  setup: (props: { which: string }) => () =>
    h("div", [
      h(Island, {
        component: props.which === "toggle" ? toggle : counter,
        props: { start: 1 },
        on: "visible",
        persist: "p",
      }),
      h(Island, { component: badge }),
    ]),
}

const { written, swapped, connects, elements } = await islandReferences(entry, Page)
const keys = elements.map((el) => (el as unknown as { __vnode: { key: unknown } }).__vnode.key)
console.log(JSON.stringify({ written, swapped, keys, connects }))
process.exit(0)
