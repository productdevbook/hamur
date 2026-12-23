import { useRoute, read } from "@hamur/adapter-preact"
import { loadNestedChild } from "#server"

export const reads = { nestedChild: read(loadNestedChild) }

export default function Child() {
  const route = useRoute()
  return (
    <>
      <p>Child</p>
      <p>{`Matched: ${route.matched.map((match) => `${match.name}:${match.path}`).join(",")}`}</p>
      <pre>{JSON.stringify(route.matched)}</pre>
    </>
  )
}
