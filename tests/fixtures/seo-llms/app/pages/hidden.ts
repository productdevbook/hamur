import { useSeoMeta } from "@hamur/adapter-html"

export default function Hidden(): string {
  useSeoMeta({ title: "Hidden", robots: "noindex" })
  return "<main><h1>Hidden</h1></main>"
}
