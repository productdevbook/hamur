import { useError } from "@hamur/adapter-html"

export default function DashError(): string {
  return `<div><h2>Dash boundary ${useError()?.status}</h2><button type="button" data-retry>Retry</button></div>`
}
