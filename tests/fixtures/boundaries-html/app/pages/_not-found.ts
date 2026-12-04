import { useError } from "@hamur/adapter-html"

export default function PageNotFound(): string {
  return `<h1>Page not found ${useError()?.status}</h1>`
}
