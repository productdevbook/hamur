import { useFormStatus } from "@hamur/adapter-preact"

export default function SubmitButton() {
  const status = useFormStatus()
  return (
    <>
      <button disabled={status.pending}>Save</button>
      <p>{`Form pending: ${status.pending}`}</p>
      <p>{`Form action: ${status.action ?? "none"}`}</p>
    </>
  )
}
