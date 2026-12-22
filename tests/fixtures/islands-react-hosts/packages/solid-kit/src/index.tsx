import { createSignal, untrack } from "solid-js"

export function KitButton(props: { start: number }) {
  const [count, setCount] = createSignal(untrack(() => props.start))
  return (
    <button type="button" id="kit-counter" onClick={() => setCount(count() + 1)}>
      {`Kit ${count()}`}
    </button>
  )
}
