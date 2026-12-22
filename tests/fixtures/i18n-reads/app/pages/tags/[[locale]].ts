import { useRoute } from "@hamur/adapter-html"

export const meta = { layout: false }

export default function Tags(): string {
  return `<main><h1>Tags ${useRoute().params.locale ?? "none"}</h1></main>`
}
