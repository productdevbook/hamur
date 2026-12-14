// Run by svelte.test.ts as `bun --conditions=browser`, so `svelte` resolves to its client runtime; prints JSON.
import { compileSvelte, compileSvelteModule } from "../../../../adapter-svelte/src/plugin.ts"
import { target } from "../../../../adapter-svelte/src/test/fake-dom.ts"
import { registerSvelte } from "./svelte-plugin.ts"

Bun.plugin({
  name: "hamur-svelte-adapter-client",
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
registerSvelte("client")

const { mount, update } = await import("../../../../adapter-svelte/src/runtime/client.ts")
const { i18n, noPrefixI18n, routes } = await import("./runtime.ts")
const { mounts, texts } = await import("./svelte-log.ts")
const { default: Page } = await import("./SvelteReporting.svelte")

const context = (route: typeof routes.fr, runtime: unknown = i18n) =>
  ({
    url: new URL(`http://localhost${route.path}`),
    route,
    tree: { components: [{ id: "page", component: Page }] },
    payload: { data: {} },
    head: {},
    app: { i18n: runtime },
    baseURL: "/",
    href: (to: string) => to,
    root: target,
  }) as never

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
if (process.argv[2] === "set-locale") {
  const runtime: ReturnType<typeof noPrefixI18n> = noPrefixI18n(async () => update(context(routes.about, runtime)))
  await mount(context(routes.about, runtime))
  await settle()
  await runtime.setLocale("fr")
  await settle()
} else {
  await mount(context(routes.fr))
  update(context(routes.home))
  await settle()
}
console.log(JSON.stringify({ mounts: mounts.length, texts }))
