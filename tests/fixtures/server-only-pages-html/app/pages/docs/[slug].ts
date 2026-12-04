import { useRoute } from "@hamur/adapter-html"

export const meta = { serverOnly: true }

export default function Doc(): string {
  return `<h1>Doc ${String(useRoute().params.slug)}</h1>`
}
