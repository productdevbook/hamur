import { createSignal } from "solid-js"

export default function Eager(props: { label: string }) {
  const [count, setCount] = createSignal(0)
  return (
    <button type="button" id="eager" onClick={() => setCount(count() + 1)}>
      {`${props.label} ${count()}`}
    </button>
  )
}
