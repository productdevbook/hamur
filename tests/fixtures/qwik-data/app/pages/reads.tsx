import { component$ } from "@qwik.dev/core"
import { Outlet, read, useData } from "@hamur/adapter-qwik"
import { loadHome } from "#server"

export const reads = { home: read(loadHome) }

export default component$(() => {
  const data = useData(reads)
  return (
    <main>
      <h1>Reads page</h1>
      <p id="own">{data.value.home.greeting}</p>
      <Outlet name="side" />
    </main>
  )
})
