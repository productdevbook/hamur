import type { ReactNode } from "react"
import { ErrorBoundary } from "@hamur/adapter-react"

export default function Widget({ children }: { children?: ReactNode }) {
  return (
    <ErrorBoundary
      fallback={({ error, reset }) => (
        <div>
          <p>{error instanceof Error ? error.message : "Something went wrong"}</p>
          <button type="button" onClick={reset}>
            Try again
          </button>
        </div>
      )}
    >
      {children}
    </ErrorBoundary>
  )
}
