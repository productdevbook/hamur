import { createSignal } from "solid-js"

export default function Narrow(props: { label: string }) {
  const [count, setCount] = createSignal(0)
  return (
    <button type="button" id="narrow" onClick={() => setCount(count() + 1)}>
      {`${props.label} ${count()}`}
    </button>
  )
}
