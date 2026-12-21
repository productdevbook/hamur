import { createSignal } from "solid-js"
import format from "./_format.ts"

export default function Counter(props: { start: number; label: string }) {
  const [count, setCount] = createSignal(props.start)
  return (
    <button type="button" id="solid-counter" onClick={() => setCount(count() + 1)}>
      {format(props.label, count())}
    </button>
  )
}
