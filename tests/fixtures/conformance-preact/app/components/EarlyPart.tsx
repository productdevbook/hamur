import { useState } from "preact/hooks"

export default function EarlyPart() {
  const [taps, setTaps] = useState(0)
  return (
    <button id="part" type="button" data-early="lazy-part" onClick={() => setTaps((n) => n + 1)}>
      {`part: ${taps}`}
    </button>
  )
}
