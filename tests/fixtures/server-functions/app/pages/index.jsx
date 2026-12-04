import { useState } from "react"
import { getTime } from "#server"

export default function Home() {
  const [result, setResult] = useState("idle")
  const run = async () => {
    const time = await getTime()
    setResult(time instanceof Date ? `Date ${time.toISOString()}` : `not a Date: ${typeof time}`)
  }
  return (
    <main>
      <h1>Server functions</h1>
      <button type="button" onClick={run}>
        Get time
      </button>
      <output id="result">{result}</output>
    </main>
  )
}
