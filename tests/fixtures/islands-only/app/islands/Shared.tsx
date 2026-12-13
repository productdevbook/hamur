import { useState } from "@hamur/adapter-react"

export default function Shared({ start }: { start: number }) {
  const [count, setCount] = useState("shared-count", () => start)
  return (
    <button type="button" id="shared" onClick={() => setCount(count + 1)}>
      {`Shared ${count}`}
    </button>
  )
}
