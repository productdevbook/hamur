import { Await, read, useData } from "@hamur/adapter-react"
import { getNotice, getVisitor } from "#server"

export const meta = { rules: { prerender: "shell" } }

export const reads = { notice: read(getNotice), visitor: read(getVisitor, undefined, { lazy: true }) }

export default function Visit() {
  const { notice, visitor } = useData(reads)
  return (
    <main>
      <h1>{notice}</h1>
      <Await resolve={visitor} fallback={<p id="visitor-fallback">Loading the visitor</p>}>
        {(name) => <p id="visitor">{name}</p>}
      </Await>
    </main>
  )
}
