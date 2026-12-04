import { Link, useSnapshot } from "@hamur/adapter-solid"

export default function Snapshot() {
  let note: HTMLTextAreaElement | undefined
  useSnapshot("note", {
    capture: () => note?.value ?? "",
    restore: (value: string) => {
      if (note) note.value = value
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
