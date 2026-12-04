import { clearError, useError } from "@hamur/adapter-react"

export default function ContactError() {
  const error = useError()
  return (
    <section>
      <h2>{error?.status === 404 ? "No such contact" : "Something went wrong"}</h2>
      <button type="button" onClick={() => void clearError()}>
        Try again
      </button>
    </section>
  )
}
