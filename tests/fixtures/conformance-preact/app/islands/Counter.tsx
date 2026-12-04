import { useState } from "preact/hooks"

export default function Counter({ start }: { start: number }) {
  const [count, setCount] = useState(start)
  return (
    <button type="button" id="k70-counter" onClick={() => setCount(count + 1)}>
      {`K70 counter ${count}`}
    </button>
  )
}
