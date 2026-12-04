import { useRef } from "preact/hooks"
import { Link, useSnapshot } from "@hamur/adapter-preact"

export default function Snapshot() {
  const note = useRef<HTMLTextAreaElement>(null)
  useSnapshot("note", {
    capture: () => note.current?.value ?? "",
    restore: (value) => {
      if (note.current) note.current.value = value
    },
  })
  return (
    <section>
      <h1>Snapshot</h1>
      <textarea name="snapshot-note" ref={note} />
      <p>
        <Link to="/about">Leave snapshot</Link>
      </p>
    </section>
  )
}
