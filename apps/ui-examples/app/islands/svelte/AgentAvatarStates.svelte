<script lang="ts">
  import { AgentAvatar } from '@hamur/ui-svelte/agent-avatar'

  const states = ['idle', 'listening', 'thinking', 'working', 'speaking', 'done', 'error', 'asleep']
</script>

<div class="agent-avatar-row">
  {#each states as state (state)}
    <figure class="agent-avatar-card">
      <AgentAvatar.Root class="agent-avatar" {state} announce={false}>
        <AgentAvatar.Face class="agent-avatar-face" />
      </AgentAvatar.Root>
      <figcaption class="muted">{state}</figcaption>
    </figure>
  {/each}
</div>
