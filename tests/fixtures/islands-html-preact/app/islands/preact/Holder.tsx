import { useState } from "preact/hooks"
import { Island } from "@hamur/adapter-preact"
import SvelteCounter from "#app/islands/svelte/SvelteCounter"

export default function Holder() {
  const [broken, setBroken] = useState(false)
  if (broken) throw new Error("Holder broke")
  return (
    <div id="holder">
      <button type="button" id="break" onClick={() => setBroken(true)}>
        Break
      </button>
      <Island component={SvelteCounter} props={{ start: 5, label: "Held" }} />
    </div>
  )
}
