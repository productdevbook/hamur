import { component$ } from "@qwik.dev/core"
import { useRoute, read } from "@hamur/adapter-qwik"
import { loadNestedChild } from "#server"

export const reads = { nestedChild: read(loadNestedChild) }

export default component$(() => {
  const route = useRoute()
  return (
    <>
      <h2>Child</h2>
      <p>{`Matched: ${route.matched.map((match) => `${match.name}:${match.path}`).join(",")}`}</p>
      <pre>{JSON.stringify(route.matched)}</pre>
    </>
  )
})
