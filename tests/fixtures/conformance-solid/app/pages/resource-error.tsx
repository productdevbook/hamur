import { Loading, createMemo } from "solid-js"
import { ErrorBoundary } from "@hamur/adapter-solid"

function Late() {
  const value = createMemo(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20))
    throw Object.assign(new Error("k35-late-secret"), {
      status: 503,
      data: { table: "k35-table" },
      cause: new Error("k35-cause"),
      code: "K35_CODE",
    })
  })
  return <p>{String(value())}</p>
}

export default function ResourceError() {
  return (
    <main>
      <h1>Resource error</h1>
      <ErrorBoundary
        fallback={({ error }) => <p>{`Caught: ${error instanceof Error ? error.message : String(error)}`}</p>}
      >
        <Loading fallback={<p>Loading</p>}>
          <Late />
        </Loading>
      </ErrorBoundary>
    </main>
  )
}
