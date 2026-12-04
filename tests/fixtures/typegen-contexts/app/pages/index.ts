import { useHead } from "@hamur/adapter-html"
import { hello } from "#server"
import { greet } from "#shared/util.ts"

export default function Home(): string {
  useHead({ title: document.title || "Home" })
  return `<main><p>${greet("page")}</p><p>${hello.url}</p></main>`
}
