import { component$, useComputed$ } from "@qwik.dev/core"
import { Link, read, useData } from "@hamur/adapter-qwik"
import { loadK80 } from "#server"

export const reads = { k80: read(loadK80) }

export default component$(() => {
  const loaded = useData(reads)
  const data = useComputed$(() => loaded.value.k80)
  return (
    <main>
      <h1>K80</h1>
      <p>{`K80 user: ${data.value.user} · ${data.value.greeting} · set on ${data.value.side}`}</p>
      <p>
        <Link to="/k80?again=1">K80 again</Link>
      </p>
    </main>
  )
})
