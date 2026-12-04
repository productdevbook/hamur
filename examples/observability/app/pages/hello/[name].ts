import { useHead, useRoute } from "@hamur/adapter-html"
import { escapeHtml } from "../../utils/escape.ts"

export default function Hello(): string {
  const { params } = useRoute()
  useHead({ title: "Hello" })
  return `<main>
  <h1>Hello ${escapeHtml(params.name)}</h1>
</main>`
}
