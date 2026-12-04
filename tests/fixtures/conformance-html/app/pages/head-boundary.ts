import { ErrorBoundary, Link, useHead } from "@hamur/adapter-html"

export default function HeadBoundary(): string {
  const caught = ErrorBoundary({
    children: () => {
      useHead({ meta: [{ name: "k32-leak" }] })
      throw new Error("kaboom")
    },
    fallback: ({ error }) => `<p>Caught: ${error instanceof Error ? error.message : String(error)}</p>`,
  })
  return `<main><h1>Head boundary</h1>${caught}${Link({ to: "/about", children: "About" })}</main>`
}
