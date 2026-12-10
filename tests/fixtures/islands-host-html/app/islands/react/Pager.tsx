import { useState } from "react"

export default function Pager() {
  const [taps, setTaps] = useState(0)
  const [pages, setPages] = useState(0)
  return (
    <div>
      <button type="button" id="react-pager-tap" onClick={() => setTaps(taps + 1)}>
        Tap
      </button>
      <a
        id="react-pager-handled"
        href="?x=1"
        onClick={(event) => {
          event.preventDefault()
          setPages(pages + 1)
        }}
      >
        Page 1
      </a>
      <a id="react-pager-fragment" href="#end">
        Fragment
      </a>
      <a id="react-pager-plain" href="?y=1">
        Plain
      </a>
      <output id="react-pager-state">{`${taps}/${pages}`}</output>
    </div>
  )
}
