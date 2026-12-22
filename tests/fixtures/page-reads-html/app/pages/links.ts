import { Link } from "@hamur/adapter-html"

export const meta = { layout: false }

export default function Links(): string {
  return `<main><h1>Links</h1>${Link({ to: "/posts/late", children: "Post" })}</main>`
}
