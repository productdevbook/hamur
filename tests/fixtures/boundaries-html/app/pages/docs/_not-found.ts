import { useError } from "@hamur/adapter-html"

export default function DocsNotFound(): string {
  return `<h2>Docs not found ${useError()?.status}</h2>`
}
