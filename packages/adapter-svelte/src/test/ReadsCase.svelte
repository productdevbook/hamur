<script lang="ts">
  import type { Snippet } from "svelte"
  import { DECLARATIONS, shown } from "../../../../tests/utils/page-reads.ts"
  import { Outlet, useData } from "../index.ts"

  let { label = "boundary", side = false, children }: { label?: string; side?: boolean; children?: Snippet } = $props()
  const calls = DECLARATIONS.map((reads) => {
    const data = useData(reads)
    return () => data.value
  })
</script>

<i>{shown(label, calls)}</i>
{@render children?.()}
{#if side}<Outlet name="side" />{/if}
