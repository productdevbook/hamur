import { component$ } from "@qwik.dev/core"
import { param, read, useData } from "@hamur/adapter-qwik"
import { getSection } from "#server"

export const reads = { section: read(getSection, { id: param("id") }) }

export default component$(() => {
  const data = useData(reads)
  return <p>{`Over the gallery: ${data.value.section.name}`}</p>
})
