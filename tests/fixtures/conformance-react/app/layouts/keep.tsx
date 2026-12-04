import { ErrorBoundary } from "@hamur/adapter-react"
import type { ReactNode } from "react"

export default function KeepLayout({ children }: { children?: ReactNode }) {
  return (
    <div>
      <header>Keep layout</header>
      <ErrorBoundary
        fallback={({ error }) => <p>{`Layout caught: ${error instanceof Error ? error.message : String(error)}`}</p>}
      >
        {children}
      </ErrorBoundary>
    </div>
  )
}
