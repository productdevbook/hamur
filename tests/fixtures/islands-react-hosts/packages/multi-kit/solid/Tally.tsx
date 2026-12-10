import { createSignal } from "solid-js"

export function Tally(props: { start: number }) {
  const [count, setCount] = createSignal(props.start)
  return (
    <button type="button" id="multi-solid" onClick={() => setCount(count() + 1)}>
      {`Multi Solid ${count()}`}
    </button>
  )
}
