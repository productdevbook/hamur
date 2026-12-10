import { useState } from "preact/hooks"
import type { ComponentChildren } from "preact"

export default function Holder({ children }: { children?: ComponentChildren }) {
  const [broken, setBroken] = useState(false)
  if (broken) throw new Error("Holder broke")
  return (
    <div id="holder">
      <button type="button" id="break" onClick={() => setBroken(true)}>
        Break
      </button>
      {children}
    </div>
  )
}
