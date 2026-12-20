import { expect, test } from "bun:test"
import { createSSRApp, h } from "vue"
import { renderToString } from "vue/server-renderer"
import type { CmsFormProps } from "../form.ts"
import { canonical, FORM, PROPS } from "./test/support.ts"
import { CmsForm } from "./vue.ts"

const html = async (props: CmsFormProps) =>
  canonical(await renderToString(createSSRApp({ render: () => h("main", [h(CmsForm, props)]) })))

test("the form has the markup of every library, and nothing is drawn for a form without fields", async () => {
  expect(await html(PROPS)).toBe(`<main>${FORM}</main>`)
  expect(await html({ form: "gone" })).toBe("<main></main>")
})
