import { navigateTo } from "hamur/app"
import { useEffect, useState } from "react"

export default function GoToB() {
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return (
    <button type="button" onClick={() => void navigateTo("/swap-b")}>
      {ready ? "Go to B" : "Wait"}
    </button>
  )
}
