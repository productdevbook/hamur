<script lang="ts">
  import type { Snippet } from 'svelte'
  import MediaPlayerStatus from './parts/MediaPlayerStatus.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
</script>

{@render children?.()}<MediaPlayerStatus />
