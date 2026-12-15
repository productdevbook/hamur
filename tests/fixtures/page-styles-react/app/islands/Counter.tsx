import { useState } from "react"
import Card from "../components/Card.tsx"

export default function Counter() {
  const [count, setCount] = useState(0)
  return (
    <Card id="counter-card">
      <button type="button" id="counter" onClick={() => setCount(count + 1)}>{`Count ${count}`}</button>
    </Card>
  )
}
