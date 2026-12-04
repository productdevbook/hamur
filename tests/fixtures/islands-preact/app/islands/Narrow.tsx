import { useState } from "preact/hooks"

export default function Narrow({ label }: { label: string }) {
  const [count, setCount] = useState(0)
  return (
    <button type="button" id="narrow" onClick={() => setCount(count + 1)}>
      {`${label} ${count}`}
    </button>
  )
}
