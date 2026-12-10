<script lang="ts">
  import type { Snippet } from 'svelte'
  import ClipboardStatus from './parts/ClipboardStatus.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
</script>

{@render children?.()}<ClipboardStatus />
