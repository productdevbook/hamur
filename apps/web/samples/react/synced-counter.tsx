import { useSyncedState } from "@hamur/adapter-react"

export default function SharedCounter() {
  const [count, setCount] = useSyncedState("count", 0, { room: "lobby" })
  return (
    <button type="button" onClick={() => setCount(count + 1)}>
      Everyone clicked {count} times
    </button>
  )
}
