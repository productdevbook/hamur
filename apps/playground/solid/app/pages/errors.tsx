import { createError, showError } from "hamur/app"
import { ErrorBoundary, Link } from "@hamur/adapter-solid"

function Thrower(): never {
  throw new Error("Thrown during render")
}

export default function Errors() {
  return (
    <main>
      <h1>Errors</h1>
      <ErrorBoundary fallback={({ error }) => <p>Caught: {error instanceof Error ? error.message : String(error)}</p>}>
        <Thrower />
      </ErrorBoundary>
      <button type="button" onClick={() => showError(createError({ status: 418, message: "Teapot" }))}>
        Show error
      </button>
      <nav>
        <Link to="/">Home</Link> <Link to={"/missing" as string}>Missing page</Link>
      </nav>
    </main>
  )
}
