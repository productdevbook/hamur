import { useState } from "preact/hooks"
import { Outlet } from "@hamur/adapter-preact"

export default function Frame() {
  const [count, setCount] = useState(0)
  return (
    <section>
      <button type="button" onClick={() => setCount(count + 1)}>{`Layout count ${count}`}</button>
      <Outlet />
    </section>
  )
}
