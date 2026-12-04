import { createSignal } from "solid-js"

export default function Counter(props: { start: number }) {
  const [count, setCount] = createSignal(props.start)
  return (
    <button type="button" onClick={() => setCount(count() + 1)}>
      {`Likes ${count()}`}
    </button>
  )
}
