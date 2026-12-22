import { createSignal } from "solid-js"

export default function Counter(props: { start: number; label: string }) {
  const [count, setCount] = createSignal(props.start)
  return (
    <button type="button" id="solid-counter" onClick={() => setCount(count() + 1)}>
      {`${props.label} ${count()}`}
    </button>
  )
}
