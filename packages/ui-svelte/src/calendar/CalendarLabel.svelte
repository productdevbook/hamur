<script lang="ts">
  import type { Snippet } from 'svelte'
  import { useCalendarLabel } from './context'

  let { children }: { children?: Snippet | undefined } = $props()
  const label = useCalendarLabel()
</script>

{#if children}{@render children()}{:else}{label?.()}{/if}
