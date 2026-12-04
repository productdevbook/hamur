import { onBeforeRouteLeave, useBlocker, useRouter, useSnapshot } from "@hamur/adapter-react"
import { useRef, useState } from "react"

export default function Editor() {
  const [dirty, setDirty] = useState(false)
  const note = useRef<HTMLTextAreaElement>(null)
  const router = useRouter()
  const blocker = useBlocker(({ to }) => dirty && to !== null)

  onBeforeRouteLeave((to) => (to.path === "/login" ? true : !dirty))
  useSnapshot("note", {
    capture: () => note.current?.value ?? "",
    restore: (value) => void (note.current && (note.current.value = value)),
  })

  return (
    <form>
      <textarea ref={note} onChange={() => setDirty(true)} />
      <button type="button" onClick={() => router.pushState("", { step: 2 })}>
        Next step
      </button>
      {blocker.state === "blocked" && (
        <dialog open>
          Leave without saving?{" "}
          <button type="button" onClick={blocker.proceed}>
            Leave
          </button>{" "}
          <button type="button" onClick={blocker.reset}>
            Stay
          </button>
        </dialog>
      )}
    </form>
  )
}
