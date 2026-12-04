import { useFetch } from "@hamur/adapter-preact"
import { useState } from "preact/hooks"

export default function Reader() {
  const [show, setShow] = useState(true)
  const { data } = useFetch<number>("/api/n")
  return (
    <main>
      <button type="button" onClick={() => setShow(!show)}>
        Toggle
      </button>
      {show ? <p>{`Reader: ${data ?? "none"}`}</p> : null}
    </main>
  )
}
