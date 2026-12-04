import { ErrorBoundary, Link } from "@hamur/adapter-html"

export default function Boundary(): string {
  const caught = ErrorBoundary({
    children: () => {
      throw new Error("Thrown during render")
    },
    fallback: ({ error }) => `<p>Caught: ${error instanceof Error ? error.message : String(error)}</p>`,
  })
  return `<main>
  <h1>Boundary</h1>
  ${caught}
  <nav>${Link({ to: "/", children: "Home" })}</nav>
</main>`
}
