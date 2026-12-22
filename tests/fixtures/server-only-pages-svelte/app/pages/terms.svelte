<script module lang="ts">
  import { read } from "@hamur/adapter-svelte"
  import { getTerms } from "../terms.ts"

  export const meta = { serverOnly: true }

  export const reads = { terms: read(getTerms) }
</script>

<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"
  import { HEAVY } from "../heavy.ts"

  const data = useData(reads)
</script>

<article data-heavy={HEAVY.length}>
  <h1>HAMUR_PAGE_MARKER_595</h1>
  <p>{data.value.terms.version}</p>
</article>
