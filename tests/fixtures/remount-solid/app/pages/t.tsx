import { createSignal } from "solid-js"
import { Outlet } from "@hamur/adapter-solid"

export default function Frame() {
  const [count, setCount] = createSignal(0)
  return (
    <section>
      <button type="button" onClick={() => setCount(count() + 1)}>{`Layout count ${count()}`}</button>
      <Outlet />
    </section>
  )
}
