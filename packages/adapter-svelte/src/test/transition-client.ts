// Run by index.test.ts as `bun --conditions=browser`, so `svelte` resolves to its client runtime: Svelte renders into the fake DOM and the core reads the update's mutations; prints JSON.
import { compileSvelte, compileSvelteModule } from "../plugin.ts"
import { createFakeDom, installFakeDom } from "../../../../tests/utils/fake-dom.ts"
import { runScenarios, type TreeName } from "../../../../tests/utils/transition-scenarios.ts"

installFakeDom()
Bun.plugin({
  name: "hamur-svelte-client-test",
  setup(build) {
    build.onLoad({ filter: /adapter-svelte[\\/]src[\\/].*\.svelte\.ts$/, namespace: "file" }, async ({ path }) => ({
      contents: compileSvelteModule(path, await Bun.file(path).text(), "client"),
      loader: "js",
    }))
    build.onLoad({ filter: /adapter-svelte[\\/]src[\\/].*\.svelte$/, namespace: "file" }, async ({ path }) => ({
      contents: compileSvelte(path, await Bun.file(path).text(), "client").code,
      loader: "js",
    }))
  },
})

const { mount, update } = await import("../runtime/client.ts")
const { default: PageA } = await import("./TransitionA.svelte")
const { default: PageB } = await import("./TransitionB.svelte")
const { default: TextA } = await import("./TransitionTextA.svelte")
const { default: TextB } = await import("./TransitionTextB.svelte")
const { default: LayoutOne } = await import("./TransitionLayoutOne.svelte")
const { default: LayoutTwo } = await import("./TransitionLayoutTwo.svelte")
type Context = Parameters<typeof update>[0]

const dom = createFakeDom()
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
