import { createSignal } from "solid-js"

export default function Counter(props: { start: number }) {
  const [count, setCount] = createSignal(props.start)
  return (
    <button type="button" id="k70-counter" onClick={() => setCount(count() + 1)}>
      {`K70 counter ${count()}`}
    </button>
  )
}
