import { ErrorBoundary } from "@hamur/adapter-html"

export default function Page(): string {
  const caught = ErrorBoundary({
    children: () => {
      throw new Error("kaboom")
    },
    fallback: ({ error }) => `<p>Caught: ${error instanceof Error ? error.message : String(error)}</p>`,
  })
  return `<main><h1>Boundary</h1>${caught}</main>`
}
