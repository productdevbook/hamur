import { expect, test } from "bun:test"
import { createSSRApp, h, type VNode } from "vue"
import { renderToString } from "vue/server-renderer"
import { canonical, COMMENTS, COMMENTS_PROPS, FORM, NO_COMMENTS, PROPS } from "./test/support.ts"
import { CmsComments, CmsForm } from "./vue.ts"

const html = async (node: () => VNode) =>
  canonical(await renderToString(createSSRApp({ render: () => h("main", [node()]) })))

test("the form has the markup of every library, and nothing is drawn for a form without fields", async () => {
  expect(await html(() => h(CmsForm, PROPS))).toBe(`<main>${FORM}</main>`)
  expect(await html(() => h(CmsForm, { form: "gone" }))).toBe("<main></main>")
})

test("the comments have the markup of every library, and nothing is drawn where there are none and none can be sent", async () => {
  expect(await html(() => h(CmsComments, COMMENTS_PROPS))).toBe(`<main>${COMMENTS}</main>`)
  expect(await html(() => h(CmsComments, NO_COMMENTS))).toBe("<main></main>")
})
