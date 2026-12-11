import { createSignal } from "solid-js"

export default function Shown(props: { start: number }) {
  const [count, setCount] = createSignal(props.start)
  return (
    <button type="button" id="shown-solid" data-marker="marker-shown-solid" onClick={() => setCount(count() + 1)}>
      {`Shown solid ${count()}`}
    </button>
  )
}
