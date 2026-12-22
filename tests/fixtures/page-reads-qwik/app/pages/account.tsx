import { component$ } from "@qwik.dev/core"
import { read, useData } from "@hamur/adapter-qwik"
import { getMe } from "#server"

export const meta = { layout: false }

export const reads = { me: read(getMe) }

export default component$(() => {
  const data = useData(reads)
  return (
    <main>
      <h1>{`Account of ${data.value.me.user}`}</h1>
    </main>
  )
})
