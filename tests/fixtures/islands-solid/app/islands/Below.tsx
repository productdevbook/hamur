import { createSignal } from "solid-js"

export default function Below(props: { label: string }) {
  const [count, setCount] = createSignal(0)
  return (
    <button type="button" id="below" onClick={() => setCount(count() + 1)}>
      {`${props.label} ${count()}`}
    </button>
  )
}
