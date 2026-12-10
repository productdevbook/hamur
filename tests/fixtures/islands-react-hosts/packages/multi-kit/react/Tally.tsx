import { useState } from "react"

export function Tally(props: { start: number }) {
  const [count, setCount] = useState(props.start)
  return (
    <button type="button" id="multi-react" onClick={() => setCount(count + 1)}>
      {`Multi React ${count}`}
    </button>
  )
}
