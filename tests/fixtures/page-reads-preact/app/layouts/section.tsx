import { Link, param, read, useData } from "@hamur/adapter-preact"
import type { ComponentChildren } from "preact"
import { useState } from "preact/hooks"
import { getSection, getVisit } from "#server"

export const reads = {
  post: read(getSection, { id: param("id") }),
  visit: read(getVisit),
}

export default function SectionLayout({ children }: { children?: ComponentChildren }) {
  const { post, visit } = useData(reads)
  const [clicks, setClicks] = useState(0)
  return (
    <div>
      <header>{`Layout: ${post.name}, visit ${visit.run}`}</header>
      <p>{`Clicks: ${clicks} in ${post.name}`}</p>
      <button type="button" onClick={() => setClicks(clicks + 1)}>
        Add
      </button>
      <nav>
        <Link to="/">Home</Link>
      </nav>
      {children}
    </div>
  )
}
