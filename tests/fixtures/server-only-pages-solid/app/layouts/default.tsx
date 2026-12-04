import { createSignal } from "solid-js"
import type { JSX } from "@solidjs/web"

export default function Counter(props: { children?: JSX.Element }) {
  const [count, setCount] = createSignal(0)
  return (
    <section>
      <button type="button" id="layout-count" onClick={() => setCount(count() + 1)}>{`Layout count ${count()}`}</button>
      {props.children}
    </section>
  )
}
