import { Link } from "@hamur/adapter-html"

export const meta = { layout: false }

export default function Links(): string {
  return `<main><h1>Links</h1>${Link({ to: "/posts/late", children: "Post" })}${Link({ to: "/archive/2026?page=2", children: "Archive" })}</main>`
}
