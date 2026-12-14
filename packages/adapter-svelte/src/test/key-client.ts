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
const { default: Child } = await import("./NestChild.svelte")
const { levels } = await import("./nest-levels.svelte.ts")

const log: string[] = []
const page = (key?: string) => ({ id: "page", component: Child, props: { log }, ...(key === undefined ? {} : { key }) })
const state = levels<ReturnType<typeof page>>([page("a")])
const app = mount(Nest as never, {
  target: target as never,
  props: {
    get components() {
      return state.value
    },
  },
})
flushSync()
const steps: Array<[string, string[]]> = [["mounted", [...log]]]
for (const [name, entry] of [
  ["same key", page("a")],
  ["new key", page("b")],
  ["no key", page()],
  ["no key again", page()],
] as const) {
  log.length = 0
  state.value = [entry]
  flushSync()
  steps.push([name, [...log].sort()])
}
unmount(app)
console.log(JSON.stringify(steps))
