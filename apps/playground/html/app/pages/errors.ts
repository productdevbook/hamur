import { createError, showError } from "hamur/app"
import { ErrorBoundary, Link, useRoute } from "@hamur/adapter-html"

export default function Errors(): string {
  if (useRoute().query.show) showError(createError({ status: 418, message: "Teapot" }))
  const caught = ErrorBoundary({
    children: () => {
      throw new Error("Thrown during render")
    },
    fallback: ({ error }) => `<p>Caught: ${error instanceof Error ? error.message : String(error)}</p>`,
  })
  return `<main>
  <h1>Errors</h1>
  ${caught}
  <nav>${Link({ to: "/", children: "Home" })} ${Link({ to: "/errors?show=1", children: "Show error" })} ${Link({ to: "/missing" as string, children: "Missing page" })}</nav>
</main>`
}
