import { Navigate } from "@hamur/adapter-html"

export default function NavigatePage(): string {
  return `<main><h1>Navigate</h1>${Navigate({ to: "/about" })}</main>`
}
