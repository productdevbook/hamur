import { useFetch } from "@hamur/adapter-solid"
import { Show, createSignal } from "solid-js"

export default function Reader() {
  const [show, setShow] = createSignal(true)
  const { data } = useFetch<number>("/api/n")
  return (
    <main>
      <button type="button" onClick={() => setShow(!show())}>
        Toggle
      </button>
      <Show when={show()}>
        <p>{`Reader: ${data() ?? "none"}`}</p>
      </Show>
    </main>
  )
}
