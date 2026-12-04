import { Link, useError } from "@hamur/adapter-html"

export default function ErrorPage(): string {
  const error = useError()
  return `<main>
  <h1>${error?.status} ${error?.message}</h1>
  <nav>${Link({ to: "/", children: "Back home" })}</nav>
</main>`
}
