import { useState as useLocalState } from "preact/hooks"
import { useState } from "@hamur/adapter-preact"
import type { ComponentChild } from "preact"

export default function Shared({ name, children }: { name: string; children?: ComponentChild }) {
  const [count, setCount] = useState("count", 0)
  const [shown, setShown] = useLocalState(true)
  return (
    <div id={`shared-${name}`}>
      <button type="button" id={`count-${name}`} onClick={() => setCount(count + 1)}>
        {`count ${count}`}
      </button>
      {shown ? children : null}
      <button type="button" id={`toggle-${name}`} onClick={() => setShown(!shown)}>
        toggle
      </button>
    </div>
  )
}
