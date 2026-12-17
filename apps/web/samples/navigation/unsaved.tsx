import { useBlocker, useRouter } from "@hamur/adapter-react"
import { useState } from "react"

export default function Editor() {
  const [text, setText] = useState("")
  const router = useRouter()
  const blocker = useBlocker(() => text !== "")
  return (
    <>
      <textarea value={text} onChange={(event) => setText(event.target.value)} />
      <button type="button" onClick={() => router.navigate("/", { block: false })}>
        Discard
      </button>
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
