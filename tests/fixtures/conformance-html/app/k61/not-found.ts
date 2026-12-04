import { useError } from "@hamur/adapter-html"

export default function K61PageNotFound(): string {
  return `<h1>K61 page not found ${useError()?.status}</h1>`
}
