import { createSignal } from "solid-js"

export default function Idle(props: { label: string }) {
  const [count, setCount] = createSignal(0)
  return (
    <button type="button" id="idle" onClick={() => setCount(count() + 1)}>
      {`${props.label} ${count()}`}
    </button>
  )
}
