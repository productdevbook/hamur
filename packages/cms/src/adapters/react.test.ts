import { expect, test } from "bun:test"
import { createElement } from "react"
import type { RenderContext } from "hamur/adapter"
import { render } from "../../../adapter-react/src/runtime/server.ts"
import { CmsForm } from "./react.ts"
import { canonical, FORM, PROPS } from "./test/support.ts"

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
  expect(await html(() => createElement(CmsForm, PROPS))).toBe(FORM)
  expect(await html(() => createElement("main", {}, createElement(CmsForm, { form: "gone" })))).toBe("<main></main>")
})
