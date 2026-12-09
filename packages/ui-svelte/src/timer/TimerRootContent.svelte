<script lang="ts">
  import type { Snippet } from 'svelte'
  import TimerStatus from './parts/TimerStatus.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
</script>

{@render children?.()}<TimerStatus />
