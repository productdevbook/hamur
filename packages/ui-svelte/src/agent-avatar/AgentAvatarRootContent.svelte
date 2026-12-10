<script lang="ts">
  import type { Snippet } from 'svelte'
  import AgentAvatarStatus from './parts/AgentAvatarStatus.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
</script>

{@render children?.()}<AgentAvatarStatus />
