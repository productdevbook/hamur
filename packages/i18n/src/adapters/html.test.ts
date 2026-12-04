import { expect, expectTypeOf, test } from "bun:test"
import { createHead } from "hamur/adapter"
import type { ClientContext, RenderContext } from "hamur/adapter"
import { withBase } from "hamur/app"
import { mount, update } from "../../../adapter-html/src/runtime/client.ts"
import { render } from "../../../adapter-html/src/runtime/server.ts"
import { useI18n, useLocale, type CurrentLocale } from "./html.ts"
import { i18n, noPrefixI18n, routes, type TestRoute } from "./test/runtime.ts"

function Page() {
  const { t, localePath, switchLocalePath } = useI18n()
  const locale = useLocale()
  return `<p>${[t("home.hello", { name: "Ada" }), locale.code, locale.language, locale.dir, locale.locales.length, localePath("/about"), switchLocalePath("ar")].join("|")}</p>`
}

const source = (route: TestRoute, component: () => string = Page, runtime: unknown = i18n) =>
  ({
    url: new URL(`http://localhost${route.path}`),
    route,
    tree: { components: [{ id: "page", component }] },
    payload: {},
    head: createHead(),
    app: { i18n: runtime },
    stream: false,
    baseURL: "/",
    href: (to: string) => withBase(to, "/"),
  }) as unknown as RenderContext & ClientContext

const unmarked = (html: string) => html.replace(/<!--\/?hamur-(?:page|layout)-->/g, "")
const html = async (route: TestRoute, component?: () => string, runtime?: unknown) =>
  unmarked(String((await render(source(route, component, runtime))).body))

test("a server render on /fr/a-propos is French with the localized paths", async () => {
  expect(await html(routes.frAbout)).toBe("<p>Bonjour Ada|fr|fr-FR|ltr|3|/fr/a-propos|/ar/hawl</p>")
})

test("/ar/hawl is rtl and an error page for /fr/nope is French", async () => {
  expect(await html(routes.arAbout)).toBe("<p>Marhaba Ada|ar|ar-EG|rtl|3|/ar/hawl|/ar/hawl</p>")
  expect(await html(routes.frNope)).toBe("<p>Bonjour Ada|fr|fr-FR|ltr|3|/fr/a-propos|/ar/nope</p>")
})

test("t, n, d and t.dynamic escape what they return", async () => {
  const stub = Object.create(i18n) as typeof i18n
  stub.translator = () =>
    ({
      locale: i18n.localeOf("/fr"),
      t: (key: string) => key,
      dynamic: (key: string) => "<i>" + key + "</i>",
      n: () => `<1> & "2"`,
      d: () => "it's >",
    }) as never
  const page = () => {
    const { t, n, d } = useI18n()
    return [t("home.hello", { name: "<b>" }), n(1), d(0), t.dynamic("cms.key")].join("|")
  }
  expect(await html(routes.fr, page, stub)).toBe(
    "home.hello|&lt;1&gt; &amp; &quot;2&quot;|it&#39;s &gt;|&lt;i&gt;cms.key&lt;/i&gt;",
  )
  const real = () => useI18n().t("home.hello", { name: "<b>" })
  expect(await html(routes.fr, real)).toBe("Bonjour &lt;b&gt;")
})

test("t.rich escapes the text of a message and its arguments and joins the handlers' HTML", async () => {
  const bold = () => useI18n().t.rich("home.bold", { name: "Ada" }, { b: (chunks) => "<b>" + chunks + "</b>" })
  const hostile = () =>
    useI18n().t.rich("home.bold", { name: "<script>alert(1)</script>" }, { b: (chunks) => "<b>" + chunks + "</b>" })
  const plain = () => useI18n().t.rich("home.bold", { name: "<script>" }, {})
  expect(await html(routes.fr, bold)).toBe("Hello <b>Ada</b>!")
  expect(await html(routes.fr, hostile)).toBe("Hello <b>&lt;script&gt;alert(1)&lt;/script&gt;</b>!")
  expect(await html(routes.fr, plain)).toBe("Hello &lt;script&gt;!")
})

test("after a navigation from /fr to / the same page shows English", async () => {
  const root = { innerHTML: "" }
  const client = (route: TestRoute) =>
    ({
      ...source(route),
      head: { push: () => ({ dispose() {} }), apply() {} },
      root,
      setRootHTML: (html: string) => void (root.innerHTML = unmarked(html)),
      navigator: {},
    }) as unknown as ClientContext
  await mount(client(routes.fr))
  expect(root.innerHTML).toBe("<p>Bonjour Ada|fr|fr-FR|ltr|3|/fr/a-propos|/ar</p>")
  update(client(routes.home))
  expect(root.innerHTML).toBe("<p>Hello Ada|en|en|ltr|3|/about|/ar</p>")
})

test("setLocale('fr') under no_prefix re-renders French through the navigator's refresh", async () => {
  const root = { innerHTML: "" }
  const client = (route: TestRoute, runtime: unknown) =>
    ({
      ...source(route, Page, runtime),
      head: { push: () => ({ dispose() {} }), apply() {} },
      root,
      setRootHTML: (html: string) => void (root.innerHTML = unmarked(html)),
      navigator: {},
    }) as unknown as ClientContext
  const runtime: ReturnType<typeof noPrefixI18n> = noPrefixI18n(async () => void update(client(routes.about, runtime)))
  await mount(client(routes.about, runtime))
  expect(root.innerHTML).toBe("<p>Hello Ada|en|en|ltr|3|/about|/about</p>")
  await runtime.setLocale("fr")
  expect(root.innerHTML).toBe("<p>Bonjour Ada|fr|fr-FR|ltr|3|/about|/about</p>")
})

test("useLocale has the shape of its library", () => {
  expectTypeOf<ReturnType<typeof useLocale>>().toEqualTypeOf<CurrentLocale>()
})
