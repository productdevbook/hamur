import { useFormStatus } from "@hamur/adapter-preact"

export default function FnPending() {
  const status = useFormStatus()
  return <p>{`Function form pending: ${status.pending}`}</p>
}
