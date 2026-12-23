<script module lang="ts">
  import { param, read, searchParam } from "@hamur/adapter-svelte"
  import { listArchive } from "#server"

  export const meta = { layout: false, dynamicParams: false }

  export const entries = [{ year: "2025" }, { year: "2026" }, { year: "2026", page: "2" }]

  export const reads = { archive: read(listArchive, { year: param("year"), page: searchParam("page") }) }
</script>

<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"

  const data = useData(reads)
</script>

<main>
  <h1>Archive</h1>
  <p>{data.value.archive.title}</p>
</main>
