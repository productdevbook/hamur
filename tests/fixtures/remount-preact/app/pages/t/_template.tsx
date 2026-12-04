import { useState } from "preact/hooks"
import { Outlet } from "@hamur/adapter-preact"

export default function Frame() {
  const [count, setCount] = useState(0)
  return (
    <div>
      <button type="button" onClick={() => setCount(count + 1)}>{`Template count ${count}`}</button>
      <Outlet />
    </div>
  )
}
