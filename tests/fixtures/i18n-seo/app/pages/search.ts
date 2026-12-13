import { useSeoMeta } from "@hamur/adapter-html"

export default function Search(): string {
  useSeoMeta({ title: "Search", robots: "noindex" })
  return "<h1>Search</h1>"
}
