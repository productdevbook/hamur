import { ErrorBoundary } from "@hamur/adapter-solid"
import type { JSX } from "@solidjs/web"

export default function KeepLayout(props: { children?: JSX.Element }) {
  return (
    <div>
      <header>Keep layout</header>
      <ErrorBoundary
        fallback={({ error }) => <p>{`Layout caught: ${error instanceof Error ? error.message : String(error)}`}</p>}
      >
        {props.children}
      </ErrorBoundary>
    </div>
  )
}
