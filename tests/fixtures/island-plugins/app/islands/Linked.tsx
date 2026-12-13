import { Link } from "@hamur/adapter-react"
import { useState } from "react"

export default function Linked() {
  const [more, setMore] = useState(false)
  return (
    <nav>
      <Link to="/plain" id="first">
        Plain
      </Link>
      <button type="button" id="more" onClick={() => setMore(true)}>
        {more ? "shown" : "more"}
      </button>
      {more ? (
        <Link to="/translated" id="second">
          Translated
        </Link>
      ) : null}
    </nav>
  )
}
