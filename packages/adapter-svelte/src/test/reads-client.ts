// Run by index.test.ts as `bun --conditions=browser`, so `svelte` resolves to its client runtime: Svelte renders into the fake DOM; prints JSON.
import { compileSvelte, compileSvelteModule } from "../plugin.ts"
import { createFakeDom, installFakeDom } from "../../../../tests/utils/fake-dom.ts"
import { navigations } from "../../../../tests/utils/page-reads.ts"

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
const { default: ReadsCase } = (await import("./ReadsCase.svelte")) as unknown as {
  default: (anchor: unknown, props: unknown) => unknown
}
const { default: Layout } = await import("./KeepLayout.svelte")
const { default: Plain } = await import("./TransitionA.svelte")
type Context = Parameters<typeof update>[0]

const dom = createFakeDom()
const page = () => (anchor: unknown, props: unknown) => ReadsCase(anchor, props)

const result = await navigations({ Layout, Leaving: page(), Plain, Twin: page() }, (context, first) =>
  (first ? mount : update)({ ...context, root: dom.root } as unknown as Context),
)
console.log(JSON.stringify(result))
