import { createSignal } from "solid-js"

export default function Only(props: { start: number }) {
  const [count, setCount] = createSignal(props.start)
  return (
    <button type="button" id="only-solid" data-marker="marker-only-solid" onClick={() => setCount(count() + 1)}>
      {`Only solid ${count()}`}
    </button>
  )
}
