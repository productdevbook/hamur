import { useBlocker } from "@hamur/adapter-react"
import { useState } from "react"

export default function Editor() {
  const [text, setText] = useState("")
  const blocker = useBlocker(() => text !== "")
  return (
    <>
      <textarea value={text} onChange={(event) => setText(event.target.value)} />
      {blocker.state === "blocked" && (
        <dialog open>
          <p>Leave without saving?</p>
          <button type="button" onClick={blocker.proceed}>
            Leave
          </button>
          <button type="button" onClick={blocker.reset}>
            Stay
          </button>
        </dialog>
      )}
    </>
  )
}
