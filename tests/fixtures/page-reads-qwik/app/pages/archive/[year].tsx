import { component$ } from "@qwik.dev/core"
import { param, read, searchParam, useData } from "@hamur/adapter-qwik"
import { listArchive } from "#server"

export const meta = { layout: false, dynamicParams: false }

export const entries = [{ year: "2025" }, { year: "2026" }, { year: "2026", page: "2" }]

export const reads = { archive: read(listArchive, { year: param("year"), page: searchParam("page") }) }

export default component$(() => {
  const data = useData(reads)
  return (
    <main>
      <h1>Archive</h1>
      <p>{data.value.archive.title}</p>
    </main>
  )
})
