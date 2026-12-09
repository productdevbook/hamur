import { component$ } from "@qwik.dev/core"
import { Link, useRoute } from "@hamur/adapter-qwik"

export default component$(() => {
  const route = useRoute()
  return (
    <main>
      <h1>K62 Settings</h1>
      <p>{`K62 groups: ${route.groups.join(",")}`}</p>
      <p>
        <Link to="/profile">K62 profile</Link>
      </p>
    </main>
  )
})
