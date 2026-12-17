<script lang="ts">
  import { AgentAvatar, AgentAvatarFace } from '../../../svelte/agent-avatar'

  let { name, rootClass }: { name: string; rootClass: string } = $props()
  let state = $state('thinking')
</script>

<AgentAvatar class={rootClass} {state} {name} announce={false}>
  <AgentAvatarFace />
</AgentAvatar>
<button type="button" data-testid="done" onclick={() => (state = 'done')}>Done</button>
