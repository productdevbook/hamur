import { Link, param, read, useData } from "@hamur/adapter-solid"
import type { JSX } from "@solidjs/web"
import { createSignal } from "solid-js"
import { getSection, getVisit } from "#server"

export const reads = {
  post: read(getSection, { id: param("id") }),
  visit: read(getVisit),
}

export default function SectionLayout(props: { children?: JSX.Element }) {
  const data = useData(reads)
  const [clicks, setClicks] = createSignal(0)
  return (
    <div>
      <header>{`Layout: ${data().post.name}, visit ${data().visit.run}`}</header>
      <p>{`Clicks: ${clicks()} in ${data().post.name}`}</p>
      <button type="button" onClick={() => setClicks((count) => count + 1)}>
        Add
      </button>
      <nav>
        <Link to="/">Home</Link>
      </nav>
      {props.children}
    </div>
  )
}
