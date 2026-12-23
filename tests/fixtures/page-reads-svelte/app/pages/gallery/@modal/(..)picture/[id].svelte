<script module lang="ts">
  import { param, read } from "@hamur/adapter-svelte"
  import { getSection } from "#server"

  export const reads = { section: read(getSection, { id: param("id") }) }
</script>

<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"

  const data = useData(reads)
</script>

<p>Over the gallery: {data.value.section.name}</p>
