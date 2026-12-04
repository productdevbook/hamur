import { createSignal } from "solid-js"

export default function Only() {
  const [count, setCount] = createSignal(0)
  return (
    <button type="button" id="k70-only" onClick={() => setCount(count() + 1)}>
      {`K70 only ${count()}`}
    </button>
  )
}
