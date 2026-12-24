import { expect, test } from "bun:test"
import { renderOgComponent, withoutHydrationMarkers } from "./component.ts"
import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E6117 } from "../diagnostics/HAMUR_E6117.ts"

test("the hydration aids of the renderers are removed, the text and its entities are kept", () => {
  expect(
    withoutHydrationMarkers(
      '<!--[--><h1 _hk=00 style="color:red">A &lt;!-- b</h1><!--]--><p _hk="i0-1">x</p><i _hk>y</i>',
    ),
  ).toBe('<h1 style="color:red">A &lt;!-- b</h1><p>x</p><i>y</i>')
})

test("Qwik's container and its attributes are removed, a colon in text or in an attribute value is kept", () => {
  expect(
    withoutHydrationMarkers(
      '<hamur-component q:container="paused" q:instance="a1b2" :><div :="L6_0" title="a :b q:c" data-x="1>0"><h1 :>Ratio : 2</h1><i q:key="k" q-e:click="x.js#s"></i></div></hamur-component>',
    ),
  ).toBe('<div title="a :b q:c" data-x="1>0"><h1>Ratio : 2</h1><i></i></div>')
})

test("HAMUR_E6117 is the error of a component template without renderComponent", () => {
  const error = new DiagnosticError(HAMUR_E6117, { name: "Post" })
  expect(error.code).toBe("HAMUR_E6117")
  expect(error.text).toContain('the component template "Post" needs')
})

test("a component renders through the adapter's renderComponent for the page, as a root of its own", async () => {
  const seen: Array<{ props: unknown; path: string; url: string; baseURL: string; idPrefix: string }> = []
  const html = await renderOgComponent(
    async (_component, props, ctx) => {
      seen.push({ props, path: ctx.route.path, url: ctx.url.href, baseURL: ctx.baseURL, idPrefix: ctx.idPrefix })
      return { html: "<!--[--><h1>A</h1><!--]-->" }
    },
    {},
    { title: "A" },
    { page: "blog/a", origin: "https://og.hamur.invalid", baseURL: "/docs/" },
  )
  expect(html).toBe("<h1>A</h1>")
  expect(seen).toEqual([
    {
      props: { title: "A" },
      path: "/blog/a",
      url: "https://og.hamur.invalid/docs/blog/a",
      baseURL: "/docs/",
      idPrefix: "og",
    },
  ])
})

test("the index page renders for /", async () => {
  let path = ""
  await renderOgComponent(
    async (_component, _props, ctx) => ((path = ctx.route.path), { html: "" }),
    {},
    {},
    { page: "index", origin: "https://x.test", baseURL: "/" },
  )
  expect(path).toBe("/")
})
