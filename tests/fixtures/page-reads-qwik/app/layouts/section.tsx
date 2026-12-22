import { component$, useSignal } from "@qwik.dev/core"
import { Link, Outlet, param, read, useData } from "@hamur/adapter-qwik"
import { getSection, getVisit } from "#server"

export const reads = {
  post: read(getSection, { id: param("id") }),
  visit: read(getVisit),
}

export default component$(() => {
  const data = useData(reads)
  const clicks = useSignal(0)
  return (
    <div>
      <header>{`Layout: ${data.value.post.name}, visit ${data.value.visit.run}`}</header>
      <p>{`Clicks: ${clicks.value} in ${data.value.post.name}`}</p>
      <button type="button" onClick$={() => clicks.value++}>
        Add
      </button>
      <nav>
        <Link to="/">Home</Link>
      </nav>
      <Outlet />
    </div>
  )
})
