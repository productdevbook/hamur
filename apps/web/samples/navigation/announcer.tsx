import { useAnnouncer, useRouteAnnouncer } from "@hamur/adapter-react"
import { useEffect } from "react"

export default function Results({ count }: { count: number }) {
  const route = useRouteAnnouncer()
  const { assertive } = useAnnouncer()
  useEffect(() => route.set(`${count} results`), [count])
  return (
    <button type="button" onClick={() => assertive("Saved")}>
      Save
    </button>
  )
}
