import { useState } from "react"
import { getData, ping } from "#server"

export default function Data() {
  const [result, setResult] = useState("idle")
  const run = async () => setResult(JSON.stringify([await getData("app"), await ping()]))
  return (
    <main>
      <button type="button" onClick={run}>
        Call
      </button>
      <output id="result">{result}</output>
    </main>
  )
}
