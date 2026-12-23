<script module lang="ts">
  import { k78Row } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { k78Row: read(k78Row, { chain: "a" }) }
</script>

<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"

  const loaded = useData(reads)
  const data = {
    get value() {
      return loaded.value.k78Row
    },
  }
</script>

<main>
  <h1>K78 chain a</h1>
  <p>Data: {JSON.stringify(data.value)}</p>
</main>
