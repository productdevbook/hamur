import { createError } from "hamur/app"
import { ErrorBoundary } from "../index.ts"

function Thrower(): never {
  throw new Error("kaboom")
}

function Teapot(): never {
  throw createError({ status: 418, message: "teapot" })
}

export default function Boundaries(props: { seen: unknown[] }) {
  const show = ({ error }: { error: unknown }) => {
    props.seen.push(error)
    return <p>Caught: {error instanceof Error ? error.message : String(error)}</p>
  }
  return (
    <main>
      <ErrorBoundary fallback={show}>
        <Thrower />
      </ErrorBoundary>
      <ErrorBoundary fallback={show}>
        <Teapot />
      </ErrorBoundary>
    </main>
  )
}
