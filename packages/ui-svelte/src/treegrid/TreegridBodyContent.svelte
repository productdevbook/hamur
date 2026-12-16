<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { TreeRow } from '@hamur/ui-core'
  import { requireRoot, useTreegridRows } from './treegridParts.svelte'

  let { children }: { children?: Snippet<[rows: readonly TreeRow[]]> | undefined } = $props()
  const rows = useTreegridRows(requireRoot())
</script>

{@render children?.(rows.value)}
