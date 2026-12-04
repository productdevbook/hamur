// Run by index.test.ts as `bun --conditions=browser`, so `solid-js` resolves to its client build: Solid renders into the fake DOM and the core reads the update's mutations; prints JSON.
import { createFakeDom, installFakeDom } from "../../../../tests/utils/fake-dom.ts"
import { runScenarios, type TreeName } from "../../../../tests/utils/transition-scenarios.ts"

installFakeDom()
const { insert } = await import("@solidjs/web")
const { mount, update } = await import("../runtime/client.ts")
type Context = Parameters<typeof update>[0]

const dom = createFakeDom()
const page = (tag: string, text: string) => () => {
  const element = document.createElement(tag)
  element.textContent = text
  return element
}
const layout = (tag: string) => (props: { children?: unknown }) => {
  const element = document.createElement(tag)
  insert(element, () => props.children)
  return element
}
const PageA = page("div", "A")
const PageB = page("div", "B")
const LayoutOne = layout("section")
const LayoutTwo = layout("main")
const TextA = () => "a"
const TextB = () => "b"
const trees: Record<TreeName, Array<{ id: string; component: unknown }>> = {
  a: [{ id: "a", component: PageA }],
  b: [{ id: "b", component: PageB }],
  "layout-1": [
    { id: "layout:one", component: LayoutOne },
    { id: "a", component: PageA },
  ],
  "layout-2": [
    { id: "layout:two", component: LayoutTwo },
    { id: "a", component: PageA },
  ],
  "text-a": [{ id: "text-a", component: TextA }],
  "text-b": [{ id: "text-b", component: TextB }],
}
const context = (tree: TreeName) =>
  ({
    url: new URL("http://localhost/"),
    route: { name: tree, path: "/", fullPath: "/", params: {}, query: {}, hash: "", meta: {}, matched: [] },
    tree: { components: trees[tree] },
    payload: { data: {} },
    head: {},
    app: {},
    baseURL: "/",
    root: dom.root,
  }) as unknown as Context

console.log(
  JSON.stringify(
    await runScenarios({ dom, mount: (tree) => mount(context(tree)), update: (tree) => update(context(tree)) }),
  ),
)
