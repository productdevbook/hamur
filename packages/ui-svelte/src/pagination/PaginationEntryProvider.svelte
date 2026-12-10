<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { PaginationEntry } from '@hamur/ui-core'
  import { providePaginationEntry } from './paginationParts.svelte'

  let { entry, children }: { entry: PaginationEntry; children: Snippet } = $props()

  providePaginationEntry(() => entry)
</script>

{@render children()}
