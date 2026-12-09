import { component$ } from "@qwik.dev/core"
import { useRoute } from "@hamur/adapter-qwik"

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
