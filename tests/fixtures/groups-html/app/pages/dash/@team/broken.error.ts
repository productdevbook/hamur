import { useError } from "@hamur/adapter-html"

export default function TeamBrokenError(): string {
  return `<p>Team failed ${useError()?.status}</p>`
}
