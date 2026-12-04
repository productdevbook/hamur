import { useRoute } from "@hamur/adapter-html"

export default function Photo(): string {
  return `<h1>Photo ${useRoute().params.id}</h1>`
}
