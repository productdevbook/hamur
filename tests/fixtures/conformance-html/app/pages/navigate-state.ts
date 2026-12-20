import { Navigate } from "@hamur/adapter-html"

export default function NavigateStatePage(): string {
  return `<main><h1>Navigate state</h1>${Navigate({ to: "/navigate-state-target", state: { from: "old" } })}</main>`
}
