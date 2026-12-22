<script module lang="ts">
  import { param, read } from "@hamur/adapter-svelte"
  import { getRate } from "#server"

  export const meta = { layout: false }

  export const reads = { rate: read(getRate, { id: param("id") }) }
</script>

<script lang="ts">
  import { useData, useHead, useResponseHeader } from "@hamur/adapter-svelte"

  const data = useData(reads)
  useHead(() => ({ title: data.value.rate.title }))
  useResponseHeader("cache-control").value = `public, max-age=${data.value.rate.maxAge}`
</script>

<main>
  <h1>{data.value.rate.title}</h1>
</main>
