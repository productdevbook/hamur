import { useSeoMeta } from "@hamur/adapter-html"

export default function Og(): string {
  useSeoMeta({ ogImage: "/og.png" })
  return "<h1>Og</h1>"
}
