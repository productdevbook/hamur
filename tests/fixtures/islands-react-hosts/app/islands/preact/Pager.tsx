import { useState } from "preact/hooks"

export default function Pager() {
  const [taps, setTaps] = useState(0)
  const [pages, setPages] = useState(0)
  return (
    <div>
      <button type="button" id="preact-pager-tap" onClick={() => setTaps(taps + 1)}>
        Tap
      </button>
      <a
        id="preact-pager-handled"
        href="?x=1"
        onClick={(event) => {
          event.preventDefault()
          setPages(pages + 1)
        }}
      >
        Page 1
      </a>
      <a id="preact-pager-fragment" href="#end">
        Fragment
      </a>
      <a id="preact-pager-plain" href="?y=1">
        Plain
      </a>
      <output id="preact-pager-state">{`${taps}/${pages}`}</output>
    </div>
  )
}
