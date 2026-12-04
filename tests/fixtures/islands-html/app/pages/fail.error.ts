import { useError } from "@hamur/adapter-html"

export default function FailError(): string {
  return `<h2>Fail boundary ${useError()?.status}</h2>`
}
