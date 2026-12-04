import { useState as useSharedState } from "@hamur/adapter-react"

export default function Counter() {
  const [count, setCount] = useSharedState("count", 0)
  return (
    <button type="button" onClick={() => setCount((value) => value + 1)}>
      Clicked {count} times
    </button>
  )
}
