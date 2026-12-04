import { Link, useHead } from "@hamur/adapter-html"
import "./home.css"

export default function Home(): string {
  useHead({
    title: "Base",
    meta: [{ name: "description", content: "A page with no script" }],
    script: [{ innerHTML: "window.__fromUseHead = 1" }],
  })
  return `<h1>Base</h1>${Link({ to: "/other", children: "Other" })}`
}
