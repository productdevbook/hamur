import { useState } from "react"
import { useAsyncData } from "@hamur/adapter-react"
import { can } from "hamur/app"
import { readNote, toggleLock } from "#server"

export default function Home() {
  const { data } = useAsyncData(readNote)
  const [calls, setCalls] = useState(0)
  return (
    <main>
      <h1>Notes</h1>
      <p>{data}</p>
      {can("update", { type: "Document", id: "note" }) && (
        <p>
          <button type="button">Rename</button>
        </p>
      )}
      <button type="button" onClick={() => void toggleLock().then(() => setCalls(calls + 1))}>
        Toggle lock
      </button>
    </main>
  )
}
