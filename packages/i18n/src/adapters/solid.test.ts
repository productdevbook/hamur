import { expect, expectTypeOf, test } from "bun:test"
import type { Accessor } from "solid-js"
import { join } from "node:path"
import type { RenderContext } from "hamur/adapter"
import { withBase } from "hamur/app"
import { render } from "../../../adapter-solid/src/runtime/server.ts"
import { useLocale, type CurrentLocale } from "./solid.ts"
import { i18n, routes, type TestRoute } from "./test/runtime.ts"
import { Page } from "./test/solid-page.ts"
import { BoldPage, PlainPage } from "./test/solid-rich.ts"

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
  return String((await render(context)).body)
}

test("a server render on /fr/a-propos is French with the localized paths", async () => {
  expect(await html(routes.frAbout)).toBe("Bonjour Ada|fr|fr-FR|ltr|3|/fr/a-propos|/ar/hawl")
})

test("/ar/hawl is rtl and an error page for /fr/nope is French", async () => {
  expect(await html(routes.arAbout)).toBe("Marhaba Ada|ar|ar-EG|rtl|3|/ar/hawl|/ar/hawl")
  expect(await html(routes.frNope)).toBe("Bonjour Ada|fr|fr-FR|ltr|3|/fr/a-propos|/ar/nope")
})

test("after a navigation from /fr to / the same component shows English and mounts once", async () => {
  const run = Bun.spawn(["bun", "--conditions=browser", join(import.meta.dir, "test/solid-client.ts")], {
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
  const run = Bun.spawn(["bun", "--conditions=browser", join(import.meta.dir, "test/solid-client.ts"), "set-locale"], {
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
  const clean = async (component: unknown) => (await html(routes.fr, component)).replace(/<!--.*?-->/g, "")
  expect(await clean(BoldPage)).toBe("Hello [Ada]!")
  expect(await clean(PlainPage)).toBe("Hello Ada!")
})

test("useLocale has the shape of its library", () => {
  expectTypeOf<ReturnType<typeof useLocale>>().toEqualTypeOf<Accessor<CurrentLocale>>()
})
