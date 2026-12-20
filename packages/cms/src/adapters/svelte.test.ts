import { expect, test } from "bun:test"
import { join } from "node:path"
import type { RenderContext } from "hamur/adapter"
import { compileSvelte, compileSvelteModule } from "../../../adapter-svelte/src/plugin.ts"
import { canonical, FORM } from "./test/support.ts"

const adapter = join(import.meta.dir, "../../../adapter-svelte")

Bun.plugin({
  name: "hamur-cms-svelte-server",
  setup(build) {
    build.onLoad({ filter: /adapter-svelte[\\/]src[\\/].*\.svelte\.ts$/, namespace: "file" }, async ({ path }) => ({
      contents: compileSvelteModule(path, await Bun.file(path).text(), "server"),
      loader: "js",
    }))
    build.onLoad({ filter: /adapter-svelte[\\/]src[\\/].*\.svelte$/, namespace: "file" }, async ({ path }) => ({
      contents: compileSvelte(path, await Bun.file(path).text(), "server").code,
      loader: "js",
    }))
    build.onLoad({ filter: /packages[\\/]cms[\\/]src[\\/]adapters[\\/].*\.svelte$/ }, async ({ path }) => ({
      contents: compileSvelte(path, await Bun.file(path).text(), "server").code.replace(
        /(from|import) ['"](svelte(?:\/[^'"]*)?)['"]/g,
        (_, keyword: string, specifier: string) => `${keyword} "${Bun.resolveSync(specifier, adapter)}"`,
      ),
      loader: "js",
    }))
  },
})

const { render } = await import("../../../adapter-svelte/src/runtime/server.ts")
const { default: Page } = await import("./test/FormPage.svelte")

test("the form has the markup of every library, and nothing is drawn for a form without fields", async () => {
  const context = {
    url: new URL("http://localhost/"),
    route: { path: "/" },
    tree: { components: [{ id: "page", component: Page }] },
    payload: {},
    head: {},
    app: {},
    stream: false,
    baseURL: "/",
    href: (to: string) => to,
  } as unknown as RenderContext
  expect(canonical(String((await render(context)).body))).toBe(`<main>${FORM}</main><footer></footer>`)
})
