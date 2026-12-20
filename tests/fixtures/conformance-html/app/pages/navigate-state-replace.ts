import { Navigate } from "@hamur/adapter-html"

export default function NavigateStatePage(): string {
  return `<main><h1>Navigate state replace</h1>${Navigate({ to: "/navigate-state-target", replace: true, state: { from: "old" } })}</main>`
}
