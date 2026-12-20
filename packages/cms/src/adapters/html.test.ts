import { expect, test } from "bun:test"
import { CmsForm } from "./html.ts"
import { canonical, FORM, PROPS } from "./test/support.ts"

test("the form is HTML with every label, value and address escaped, and nothing for a form without fields", () => {
  const html = CmsForm(PROPS)
  expect(canonical(html)).toBe(FORM)
  expect(html).toStartWith(
    '<form class="cms-form" method="post" action="/api/_cms/forms/contact" enctype="multipart/form-data">' +
      '<p><label>Name &lt;b&gt; <input name="name" required maxlength="20" type="text"></label></p>',
  )
  expect(html).toContain('<p hidden><label>Leave this empty <input type="text" name="_website" tabindex="-1"')
  expect(CmsForm({ form: "gone" })).toBe("")
  expect(CmsForm({ form: "contact", action: '"><script>', fields: PROPS.fields! })).toContain(
    'action="&quot;&gt;&lt;script&gt;"',
  )
})
