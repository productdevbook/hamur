import { useState } from "preact/hooks"

Object.assign(globalThis, { __lazyCounterLoaded: true })

export default function LazyCounter({ start }: { start: number }) {
  const [count, setCount] = useState(start)
  return (
    <button type="button" onClick={() => setCount((value) => value + 1)}>
      {`lazy-count: ${count}`}
    </button>
  )
}
