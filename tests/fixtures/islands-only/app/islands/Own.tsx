import { useState } from "react"

export default function Own({ start }: { start: number }) {
  const [count, setCount] = useState(start)
  return (
    <button type="button" id="own" data-marker="marker-own-react" onClick={() => setCount(count + 1)}>
      {`Own ${count}`}
    </button>
  )
}
