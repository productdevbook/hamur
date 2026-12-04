import { useEffect, useState } from "preact/hooks"

export default function Counter(props: { start?: number }) {
  const start = props.start ?? 0
  const [count, setCount] = useState(start)
  useEffect(() => setCount(start), [start])
  return (
    <button type="button" onClick={() => setCount((value) => value + 1)}>
      {count}
    </button>
  )
}
