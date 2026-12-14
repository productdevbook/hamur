import { expect, test } from "bun:test"
import { shareLinks } from "./share.ts"

const url = "https://example.com/a b"
const title = "Hi & bye"
const u = "https%3A%2F%2Fexample.com%2Fa%20b"
const t = "Hi%20%26%20bye"

test("each link equals its template with encodeURIComponent encoding", () => {
  expect(shareLinks({ url, title })).toEqual({
    x: `https://x.com/intent/tweet?url=${u}&text=${t}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
    bluesky: `https://bsky.app/intent/compose?text=${encodeURIComponent("Hi & bye https://example.com/a b")}`,
    email: `mailto:?subject=${t}&body=${encodeURIComponent("Hi & bye\n\nhttps://example.com/a b")}`,
    whatsapp: `https://wa.me/?text=${encodeURIComponent("Hi & bye https://example.com/a b")}`,
    reddit: `https://www.reddit.com/submit?url=${u}&title=${t}`,
    telegram: `https://t.me/share/url?url=${u}&text=${t}`,
  })
})

test("text replaces title in the text slots and not in the subject or title", () => {
  const links = shareLinks({ url, title, text: "Read this" })
  expect(links.x).toBe(`https://x.com/intent/tweet?url=${u}&text=Read%20this`)
  expect(links.telegram).toBe(`https://t.me/share/url?url=${u}&text=Read%20this`)
  expect(links.email).toBe(`mailto:?subject=${t}&body=${encodeURIComponent("Read this\n\nhttps://example.com/a b")}`)
  expect(links.reddit).toBe(`https://www.reddit.com/submit?url=${u}&title=${t}`)
  expect(links.bluesky).toBe(
    `https://bsky.app/intent/compose?text=${encodeURIComponent("Read this https://example.com/a b")}`,
  )
})

test("mastodon adds the share URL of the given host and is absent otherwise", () => {
  expect(shareLinks({ url, title }).mastodon).toBeUndefined()
  expect(shareLinks({ url, title, mastodon: "mastodon.social" }).mastodon).toBe(
    `https://mastodon.social/share?text=${encodeURIComponent("Hi & bye https://example.com/a b")}`,
  )
})

test("a relative or non-http url throws", () => {
  expect(() => shareLinks({ url: "/a", title })).toThrow('shareLinks: url must be absolute (got "/a")')
  expect(() => shareLinks({ url: "mailto:a@b.c", title })).toThrow(
    'shareLinks: url must be absolute (got "mailto:a@b.c")',
  )
  expect(() => shareLinks({ url: "/a", title })).toThrow(expect.objectContaining({ code: "HAMUR_E6416" }))
})

test("a mastodon value that is not a host name throws", () => {
  expect(() => shareLinks({ url, title, mastodon: "https://x" })).toThrow(
    'shareLinks: mastodon must be a host name such as "mastodon.social" (got "https://x")',
  )
  expect(() => shareLinks({ url, title, mastodon: "https://x" })).toThrow(
    expect.objectContaining({ code: "HAMUR_E6417" }),
  )
})
