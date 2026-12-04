import { waitForAbort, waitState } from "#server"

export default function Wait() {
  return (
    <p>
      {waitForAbort.url} {waitState.url}
    </p>
  )
}
