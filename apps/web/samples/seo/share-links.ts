import { shareLinks } from "@hamur/seo/share"

const links = shareLinks({
  url: "https://example.com/blog/hello",
  title: "Hello",
  text: "A first post",
  mastodon: "mastodon.social",
})

export const buttons = [
  `<a href="${links.x}">X</a>`,
  `<a href="${links.linkedin}">LinkedIn</a>`,
  `<a href="${links.email}">Email</a>`,
]
