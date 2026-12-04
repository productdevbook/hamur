import { useState } from "react"
import { Outlet } from "@hamur/adapter-react"

export default function Frame() {
  const [count, setCount] = useState(0)
  return (
    <div>
      <button type="button" onClick={() => setCount(count + 1)}>{`Template count ${count}`}</button>
      <Outlet />
    </div>
  )
}
