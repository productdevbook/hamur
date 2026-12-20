import { expect, test } from "bun:test"
import { CmsComments, CmsForm } from "./html.ts"
import { canonical, COMMENTS, COMMENTS_PROPS, FORM, NO_COMMENTS, PROPS } from "./test/support.ts"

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

test("the comments are HTML with every name, text and address escaped, a form to answer each, and nothing where there are none and none can be sent", () => {
  const html = CmsComments(COMMENTS_PROPS)
  expect(canonical(html)).toBe(COMMENTS)
  expect(html).toStartWith(
    '<section class="cms-comments" id="comments"><h2>3 comments</h2><ol><li id="comment-a"><p><strong>Eve &lt;b&gt;</strong> ' +
      '<time datetime="2026-12-18T12:00:00.000Z">2026-12-18</time></p><p>One<br>two <em>three</em> <strong>four</strong></p>' +
      '<p><a href="https://b.test/?a=1" rel="nofollow ugc">a link</a></p><ol><li id="comment-b">',
  )
  expect(html).toContain(
    '<li id="comment-c"><p><em>This comment was deleted</em></p><ol><li id="comment-d"><p><strong>Eve</strong>',
  )
  expect([...html.matchAll(/ action="([^"]*)"/g)].map(([, action]) => action)).toEqual([
    "/api/_cms/comments/posts?entry=hello&amp;parent=a",
    "/api/_cms/comments/posts?entry=hello",
  ])
  expect(html).toContain('<a href="?comments=20#comments">Older comments</a>')
  expect(html).toContain('<a href="/login">Sign in</a> to leave a comment.')
  expect(CmsComments(NO_COMMENTS)).toBe("")
})
