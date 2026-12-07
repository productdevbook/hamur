import { component$ } from "@qwik.dev/core"
import { useLinkStatus } from "@hamur/adapter-qwik"

export const Status = component$(() => {
  const status = useLinkStatus()
  return <span class="status">{status.pending ? "pending" : "idle"}</span>
})
