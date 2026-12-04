import { useState } from "react"
import { Outlet } from "@hamur/adapter-react"

export default function Frame() {
  const [count, setCount] = useState(0)
  return (
    <section>
      <button type="button" onClick={() => setCount(count + 1)}>{`Layout count ${count}`}</button>
      <Outlet />
    </section>
  )
}
