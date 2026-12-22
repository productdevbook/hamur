import type { JSX } from "@solidjs/web"
import { createSignal, onCleanup, onSettled } from "solid-js"
import { record } from "../../lib/store.ts"

export default function Holder(props: { children?: JSX.Element }) {
  const [clicks, setClicks] = createSignal(0)
  onSettled(() => record("__mounted", "holder"))
  onCleanup(() => record("__cleanups", "holder"))
  return (
    <div id="solid-holder">
      <button type="button" id="holder-count" onClick={() => setClicks(clicks() + 1)}>
        {`Holder ${clicks()}`}
      </button>
      {props.children}
    </div>
  )
}
