import { ClientOnly } from "@hamur/adapter-react"

export default function Clock() {
  return (
    <p>
      <ClientOnly fallback="--:--">{new Date().toLocaleTimeString()}</ClientOnly>
    </p>
  )
}
