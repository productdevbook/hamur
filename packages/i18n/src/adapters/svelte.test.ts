import { expect, expectTypeOf, test } from "bun:test"
import { join } from "node:path"
import type { RenderContext } from "hamur/adapter"
import { withBase } from "hamur/app"
import { compileSvelte, compileSvelteModule } from "../../../adapter-svelte/src/plugin.ts"
import { useLocale, type CurrentLocale } from "./svelte.ts"
import { i18n, routes, type TestRoute } from "./test/runtime.ts"
import { registerSvelte } from "./test/svelte-plugin.ts"

Bun.plugin({
  name: "hamur-svelte-adapter-server",
  setup(build) {
    build.onLoad({ filter: /adapter-svelte[\\/]src[\\/].*\.svelte\.ts$/, namespace: "file" }, async ({ path }) => ({
      contents: compileSvelteModule(path, await Bun.file(path).text(), "server"),
      loader: "js",
    }))
    build.onLoad({ filter: /adapter-svelte[\\/]src[\\/].*\.svelte$/, namespace: "file" }, async ({ path }) => ({
      contents: compileSvelte(path, await Bun.file(path).text(), "server").code,
      loader: "js",
    }))
  },
})
registerSvelte("server")

const { render } = await import("../../../adapter-svelte/src/runtime/server.ts")
const { default: Page } = await import("./test/SveltePage.svelte")
const { default: BoldPage } = await import("./test/SvelteRich.svelte")
const { default: PlainPage } = await import("./test/SvelteRichPlain.svelte")

async function html(route: TestRoute, component: unknown = Page) {
  const context = {
    url: new URL(`http://localhost${route.path}`),
    route,
    tree: { components: [{ id: "page", component }] },
    payload: {},
    head: {},
    app: { i18n },
    stream: false,
    baseURL: "/",
    href: (to: string) => withBase(to, "/"),
  } as unknown as RenderContext
  return String((await render(context)).body).replace(/<!--.*?-->/g, "")
}

test("a server render on /fr/a-propos is French with the localized paths", async () => {
  expect(await html(routes.frAbout)).toBe("<p>Bonjour Ada|fr|fr-FR|ltr|3|/fr/a-propos|/ar/hawl</p>")
})

test("/ar/hawl is rtl and an error page for /fr/nope is French", async () => {
  expect(await html(routes.arAbout)).toBe("<p>Marhaba Ada|ar|ar-EG|rtl|3|/ar/hawl|/ar/hawl</p>")
  expect(await html(routes.frNope)).toBe("<p>Bonjour Ada|fr|fr-FR|ltr|3|/fr/a-propos|/ar/nope</p>")
})

test("after a navigation from /fr to / the same component shows English and mounts once", async () => {
  const run = Bun.spawn(["bun", "--conditions=browser", join(import.meta.dir, "test/svelte-client.ts")], {
    stdout: "pipe",
    stderr: "pipe",
  })
  const [out, err] = await Promise.all([new Response(run.stdout).text(), new Response(run.stderr).text()])
  expect(await run.exited, err).toBe(0)
  expect(JSON.parse(out)).toEqual({
    mounts: 1,
    texts: ["Bonjour Ada|fr|fr-FR|ltr|3|/fr/a-propos|/ar", "Hello Ada|en|en|ltr|3|/about|/ar"],
  })
})

test("setLocale('fr') under no_prefix re-renders French and the mount counter stays 1", async () => {
  const run = Bun.spawn(["bun", "--conditions=browser", join(import.meta.dir, "test/svelte-client.ts"), "set-locale"], {
    stdout: "pipe",
    stderr: "pipe",
  })
  const [out, err] = await Promise.all([new Response(run.stdout).text(), new Response(run.stderr).text()])
  expect(await run.exited, err).toBe(0)
  const { mounts, texts } = JSON.parse(out) as { mounts: number; texts: string[] }
  expect([mounts, texts[0], texts.at(-1)]).toEqual([
    1,
    "Hello Ada|en|en|ltr|3|/about|/about",
    "Bonjour Ada|fr|fr-FR|ltr|3|/about|/about",
  ])
})

test("t.rich renders a handler's result inside the sentence, and a tag without a handler renders its chunks as text", async () => {
  expect(await html(routes.fr, BoldPage)).toBe("<p>Hello <b>Ada</b>!</p>")
  expect(await html(routes.fr, PlainPage)).toBe("<p>Hello &lt;script>!</p>")
})

test("useLocale has the shape of its library", () => {
  expectTypeOf<ReturnType<typeof useLocale>>().toEqualTypeOf<CurrentLocale>()
})
