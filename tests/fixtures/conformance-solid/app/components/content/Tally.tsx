import { createSignal } from "solid-js"
import "./tally.css"

export default function Tally(props: { label: string }) {
  const [count, setCount] = createSignal(0)
  return (
    <button class="tally" onClick={() => setCount(count() + 1)}>
      {`${props.label} ${count()}`}
    </button>
  )
}
