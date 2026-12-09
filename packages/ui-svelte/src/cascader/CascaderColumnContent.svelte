<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { CascaderColumn } from '@hamur/ui-core'

  let {
    children,
    column,
  }: { children?: Snippet<[items: readonly any[]]> | undefined; column: CascaderColumn } = $props()
</script>

{@render children?.(column.items)}
