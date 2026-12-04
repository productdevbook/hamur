import { createSignal } from "solid-js"

export default function Counter(props: { start?: number }) {
  const [count, setCount] = createSignal(() => props.start ?? 0)
  return (
    <button type="button" onClick={() => setCount((value) => value + 1)}>
      {count()}
    </button>
  )
}
