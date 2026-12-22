import { component$ } from "@qwik.dev/core"
import { read } from "@hamur/adapter-qwik"
import { Throws } from "#app/components/throws.tsx"
import { loadHome } from "#server"

export const reads = { home: read(loadHome) }

export default component$(() => (
  <main>
    <Throws message="thrown beside its reads" />
  </main>
))
