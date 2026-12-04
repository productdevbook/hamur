import { onPageActivated, onPageDeactivated } from "@hamur/adapter-react"
import { useRef, useState } from "react"
import type { PageMeta } from "hamur/app"

export const meta = { keepalive: true } satisfies PageMeta

export default function Inbox() {
  const [query, setQuery] = useState("")
  const timer = useRef<ReturnType<typeof setInterval>>(undefined)
  onPageActivated(() => {
    timer.current = setInterval(() => console.log("poll"), 5000)
  })
  onPageDeactivated(() => clearInterval(timer.current))
  return <input value={query} onChange={(event) => setQuery(event.target.value)} />
}
