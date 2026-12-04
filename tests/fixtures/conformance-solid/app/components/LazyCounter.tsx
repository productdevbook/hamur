import { createSignal } from "solid-js"

Object.assign(globalThis, { __lazyCounterLoaded: true })

export default function LazyCounter(props: { start: number }) {
  const [count, setCount] = createSignal(props.start)
  return (
    <button type="button" onClick={() => setCount((value) => value + 1)}>
      {`lazy-count: ${count()}`}
    </button>
  )
}
