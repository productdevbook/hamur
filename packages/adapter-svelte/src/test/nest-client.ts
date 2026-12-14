// Run by components.test.ts as `bun --conditions=browser`, so `svelte` resolves to its client runtime; prints JSON.
import { compileSvelte, compileSvelteModule } from "../plugin.ts"
import { target } from "./fake-dom.ts"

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

const { flushSync, mount, unmount } = await import("svelte")
const { default: Nest } = await import("../Nest.svelte")
const { default: Parent } = await import("./NestParent.svelte")
const { default: Child } = await import("./NestChild.svelte")
const { levels } = await import("./nest-levels.svelte.ts")

const log: string[] = []
const parent = { id: "parent", component: Parent, props: { log } }
const child = { id: "child", component: Child, props: { log } }
const state = levels<typeof parent | typeof child>([parent])
const app = mount(Nest as never, {
  target: target as never,
  props: {
    get components() {
      return state.value
    },
  },
})
flushSync()
const steps: Array<[string, string[]]> = [["parent only", [...log]]]
for (const [name, components] of [
  ["child added", [parent, child]],
  ["child removed", [parent]],
  ["child added again", [parent, child]],
] as const) {
  log.length = 0
  state.value = [...components]
  flushSync()
  steps.push([name, [...log]])
}
log.length = 0
unmount(app)
flushSync()
steps.push(["unmounted", [...log]])
console.log(JSON.stringify(steps))
