import { isHamurError } from "hamur/app"
import { useFetch } from "@hamur/adapter-preact"

export default function Async404() {
  const { error } = useFetch("/api/k45")
  const failure = error as { status?: number; message?: string; data?: { reason?: string } } | undefined
  return (
    <main>
      <h1>Async 404</h1>
      <p>
        {failure
          ? `Err: ${failure.status} ${failure.message} | ${failure.data?.reason} | ${isHamurError(failure)}`
          : "Err: none"}
      </p>
    </main>
  )
}
