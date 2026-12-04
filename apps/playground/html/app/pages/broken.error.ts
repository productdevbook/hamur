import { Link, useError } from "@hamur/adapter-html"

export default function BrokenError(): string {
  const error = useError()
  return `<main>
  <h1>Route boundary ${error?.status}</h1>
  <p>${error?.message}</p>
  <nav>${Link({ to: "/", children: "Leave" })}</nav>
</main>`
}
