import { useAppUpdate } from "@hamur/adapter-react"

export default function NewVersion() {
  const { available, buildId, check } = useAppUpdate()

  if (available) return <p role="status">Build {buildId} is live. The next link you click loads it.</p>
  return <button onClick={() => void check()}>Check for updates</button>
}
