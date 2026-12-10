import { createSignal } from "solid-js"

export default function Badge(props: { label: string }) {
  const [count, setCount] = createSignal(0)
  return (
    <button type="button" id="layer-badge" onClick={() => setCount(count() + 1)}>
      {`${props.label} ${count()}`}
    </button>
  )
}
