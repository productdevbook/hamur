import { useAppUpdate } from "@hamur/adapter-react"
import { useState } from "react"

export default function DismissedVersion() {
  const { available, buildId } = useAppUpdate()
  const [dismissed, setDismissed] = useState<string>()

  if (!available || buildId === dismissed) return null
  return (
    <p role="status">
      A new version is live. <button onClick={() => setDismissed(buildId)}>Later</button>
    </p>
  )
}
