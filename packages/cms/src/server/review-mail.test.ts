import { expect, test } from "bun:test"
import type { ReviewNotice } from "./review-notice.ts"
import { reviewMail } from "./review-mail.ts"

const notice: ReviewNotice = {
  kind: "requested",
  site: "a",
  siteName: "Site & Co",
  collection: "posts",
  id: "p",
  version: 2,
  title: "<b>Hi</b>\r\nBcc: x@x.test",
  by: { id: "dee", name: "Dee <i>" },
  url: "https://a.test/admin/c/posts/p",
}

test("the mail of a review names who, what and where, and no text of a member is markup or a header", () => {
  const { subject, html } = reviewMail(notice)
  expect(subject).toBe("Review asked: <b>Hi</b> Bcc: x@x.test")
  expect(html).not.toMatch(/<b>|<i>/)
  expect(html).toContain("Site &amp; Co")
  expect(html).toContain('<a href="https://a.test/admin/c/posts/p">')
})

test("a note is shown whole, and an approval says when the entry is published", () => {
  const { subject, html } = reviewMail({ ...notice, title: "Hi", kind: "changes", note: "Shorter <p>\nPlease" })
  expect(subject).toBe("Changes asked: Hi")
  expect(html).toContain("Shorter &lt;p&gt;\nPlease")
  const publishAt = "2026-03-29 14:30 Europe/Istanbul"
  expect(reviewMail({ ...notice, kind: "approved", publishAt }).html).toContain(`It is published on ${publishAt}.`)
  expect(reviewMail({ ...notice, kind: "approved" }).html).toContain("It is published.")
  expect(reviewMail({ ...notice, title: "\n", id: "p\nq" }).subject).toBe("Review asked: p q")
})
