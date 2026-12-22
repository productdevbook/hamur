<script module lang="ts">
  import { read } from "@hamur/adapter-svelte"
  import { getMe } from "#server"

  export const meta = { layout: false }

  export const reads = { me: read(getMe) }
</script>

<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"

  const data = useData(reads)
</script>

<main>
  <h1>Account of {data.value.me.user}</h1>
</main>
