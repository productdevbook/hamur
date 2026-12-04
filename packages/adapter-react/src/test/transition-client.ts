// Run by index.test.ts in its own process: React renders into the fake DOM and the core reads the update's mutations; prints JSON.
import type { ReactNode } from "react"
import { createFakeDom, installFakeDom } from "../../../../tests/utils/fake-dom.ts"
import { runScenarios, type TreeName } from "../../../../tests/utils/transition-scenarios.ts"

process.env.NODE_ENV = "production"
installFakeDom()
const { createElement } = await import("react")
const { mount, update } = await import("../runtime/client.ts")
type Context = Parameters<typeof update>[0]

const dom = createFakeDom()
const PageA = () => createElement("div", null, "A")
const PageB = () => createElement("div", null, "B")
const TextA = () => "a"
const TextB = () => "b"
const LayoutOne = ({ children }: { children?: ReactNode }) => createElement("section", null, children)
const LayoutTwo = ({ children }: { children?: ReactNode }) => createElement("main", null, children)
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
