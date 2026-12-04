<script module lang="ts">
  export const meta = { serverOnly: true }
</script>

<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"
  import { HEAVY } from "../heavy.ts"

  const data = useData<{ version: string }>()
</script>

<article data-heavy={HEAVY.length}>
  <h1>HAMUR_PAGE_MARKER_595</h1>
  <p>{data.value.version}</p>
</article>
