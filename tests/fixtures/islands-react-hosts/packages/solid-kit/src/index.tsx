import { createSignal } from "solid-js"

export function KitButton(props: { start: number }) {
  const [count, setCount] = createSignal(props.start)
  return (
    <button type="button" id="kit-counter" onClick={() => setCount(count() + 1)}>
      {`Kit ${count()}`}
    </button>
  )
}
