import { useError } from "@hamur/adapter-html"

export default function K61DashError(): string {
  return `<div><h2>K61 dash boundary ${useError()?.status}</h2><button type="button" data-k61-retry>K61 retry</button></div>`
}
