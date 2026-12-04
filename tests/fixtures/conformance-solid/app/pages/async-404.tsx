import { isHamurError } from "hamur/app"
import { useFetch } from "@hamur/adapter-solid"

export default function Async404() {
  const { error } = useFetch("/api/k45")
  const line = () => {
    const failure = error() as { status?: number; message?: string; data?: { reason?: string } } | undefined
    return failure
      ? `Err: ${failure.status} ${failure.message} | ${failure.data?.reason} | ${isHamurError(failure)}`
      : "Err: none"
  }
  return (
    <main>
      <h1>Async 404</h1>
      <p>{line()}</p>
    </main>
  )
}
