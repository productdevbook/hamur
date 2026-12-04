import { expect, test } from "bun:test"
import { createComponent } from "solid-js"
import { createHead, type RenderContext } from "hamur/adapter"
import { withBase } from "hamur/app"
import { render } from "../../../adapter-solid/src/runtime/server.ts"
import { createIcons } from "../runtime/icons.ts"
import type { IconifyJSON } from "../types.ts"
import { createIcon } from "./solid-icon.ts"
import { expectHome, installMdi, registerVirtualModules } from "./test/support.ts"

const TEST: IconifyJSON = {
  prefix: "test",
  width: 24,
  height: 24,
  icons: { dot: { body: '<circle cx="12" cy="12" r="6" fill="currentColor"/>' } },
}

const Icon = createIcon(
  createIcons(
    {
      prefixes: ["test"],
      serverBundle: ["test"],
      provider: "server",
      iconifyApiEndpoint: "https://api.iconify.design",
      fetchTimeout: 1500,
      cssSelectorPrefix: "i-",
      cssWherePseudo: true,
    },
    undefined,
    new Map([["test", TEST]]),
  ),
)

async function html(component: () => unknown): Promise<string> {
  const context = {
    url: new URL("http://localhost/"),
    route: { path: "/" },
    tree: { components: [{ id: "page", component }] },
    payload: {},
    head: createHead(),
    app: { modulePayload: {}, config: { public: {} } },
    stream: false,
    baseURL: "/",
    href: (to: string) => withBase(to, "/"),
  } as unknown as RenderContext
  return String((await render(context)).body).replace(/ _hk=(?:"[^"]*"|[^\s>]*)/g, "")
}

test("a CSS-mode Icon renders the span of the other libraries, with class first as Solid's server writes it", async () => {
  expect(await html(() => createComponent(Icon, { name: "test:dot", mode: "css" }))).toBe(
    '<span class="i-test:dot" role="img" aria-hidden="true"></span>',
  )
})

test("an unknown CSS-mode Icon renders an empty span of the icon's size", async () => {
  expect(await html(() => createComponent(Icon, { name: "test:nope", mode: "css" }))).toBe(
    '<span class="i-test:nope" role="img" aria-hidden="true" style="display:inline-block;width:1em;height:1em"></span>',
  )
})

test("an SVG-mode Icon with a class writes it as given", async () => {
  expect(await html(() => createComponent(Icon, { name: "test:dot", class: "big" }))).toContain(' class="big"')
})

registerVirtualModules()
const { Icon: RegistryIcon } = await import("./solid.ts")
installMdi()

test("an SVG-mode Icon draws mdi:home from the collections loadIconCollections read, with fetch stubbed to throw", async () => {
  expectHome(await html(() => createComponent(RegistryIcon, { name: "mdi:home", mode: "svg" })))
})
