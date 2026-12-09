import { component$ } from "@qwik.dev/core"
import { useFetch } from "@hamur/adapter-qwik"
import { isHamurError } from "hamur/app"

export default component$(() => {
  const fetched = useFetch("/api/k45")
  const failure = fetched.error as { status?: number; message?: string; data?: { reason?: string } } | undefined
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
})
