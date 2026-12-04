import { DefaultErrorPage, ErrorBoundary, clearError, useError } from "@hamur/adapter-react"
import type { ErrorBoundaryProps } from "@hamur/adapter-react"

const fallback: ErrorBoundaryProps["fallback"] = ({ error, reset }) => (
  <button type="button" onClick={reset}>
    {String(error)}
  </button>
)

export function Banner() {
  const error = useError()
  if (!error) return null
  return (
    <div>
      <DefaultErrorPage error={error} />
      <button type="button" onClick={() => clearError({ redirect: "/" })}>
        Home
      </button>
    </div>
  )
}

export function Safe({ children }: { children: React.ReactNode }) {
  return <ErrorBoundary fallback={fallback}>{children}</ErrorBoundary>
}
