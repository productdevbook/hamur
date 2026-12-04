import { Link } from "@hamur/adapter-html"

export const meta = { scripts: false }

export default function Plain(): string {
  return `<h1>Plain</h1>${Link({ to: "/", children: "Home" })}`
}
