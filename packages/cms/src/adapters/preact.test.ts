import { expect, test } from "bun:test"
import { h } from "preact"
import type { RenderContext } from "hamur/adapter"
import { render } from "../../../adapter-preact/src/runtime/server.ts"
import { CmsComments, CmsForm } from "./preact.ts"
import { canonical, COMMENTS, COMMENTS_PROPS, FORM, NO_COMMENTS, PROPS } from "./test/support.ts"

async function html(component: () => unknown): Promise<string> {
  const context = {
    url: new URL("http://localhost/"),
    route: { path: "/" },
    tree: { components: [{ id: "page", component }] },
    payload: {},
    head: {},
    app: {},
    stream: false,
    baseURL: "/",
    href: (to: string) => to,
  } as unknown as RenderContext
  return canonical(String((await render(context)).body))
}

test("the form has the markup of every library, and nothing is drawn for a form without fields", async () => {
  expect(await html(() => h(CmsForm, PROPS))).toBe(FORM)
  expect(await html(() => h("main", {}, h(CmsForm, { form: "gone" })))).toBe("<main></main>")
})

test("the comments have the markup of every library, and nothing is drawn where there are none and none can be sent", async () => {
  expect(await html(() => h(CmsComments, COMMENTS_PROPS))).toBe(COMMENTS)
  expect(await html(() => h("main", {}, h(CmsComments, NO_COMMENTS)))).toBe("<main></main>")
})
