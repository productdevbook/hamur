import { useState } from "@hamur/adapter-solid"
import { createSignal, Show } from "solid-js"
import type { JSX } from "@solidjs/web"

export default function Shared(props: { name: string; children?: JSX.Element }) {
  const [count, setCount] = useState("count", 0)
  const [shown, setShown] = createSignal(true)
  return (
    <div id={`shared-${props.name}`}>
      <button type="button" id={`count-${props.name}`} onClick={() => setCount(count() + 1)}>
        {`count ${count()}`}
      </button>
      <Show when={shown()}>{props.children}</Show>
      <button type="button" id={`toggle-${props.name}`} onClick={() => setShown(!shown())}>
        toggle
      </button>
    </div>
  )
}
