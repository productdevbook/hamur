import { createSignal } from "solid-js"
import { Outlet } from "@hamur/adapter-solid"

export default function Frame() {
  const [count, setCount] = createSignal(0)
  return (
    <div>
      <button type="button" onClick={() => setCount(count() + 1)}>{`Template count ${count()}`}</button>
      <Outlet />
    </div>
  )
}
