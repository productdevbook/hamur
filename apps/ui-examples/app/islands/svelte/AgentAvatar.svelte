<script lang="ts">
  import { AgentAvatar } from '@hamur/ui-svelte/agent-avatar'
  import { play } from './_play'

  const states = ['idle', 'listening', 'thinking', 'working', 'speaking', 'done', 'error', 'asleep']
  let state = $state('thinking')
</script>

<div class="stack">
  <div class="agent-avatar-card">
    <AgentAvatar.Root
      class="agent-avatar"
      {state}
      name="Researcher"
      announce={false}
      {...play('Root')}
    >
      <AgentAvatar.Face class="agent-avatar-face" {...play('Face')} />
    </AgentAvatar.Root>
    <p class="muted agent-avatar-name">Researcher · {state}</p>
  </div>
  <div class="agent-avatar-buttons">
    {#each states as next (next)}
      <button
        type="button"
        class="button"
        aria-pressed={state === next}
        onclick={() => (state = next)}
      >
        {next}
      </button>
    {/each}
  </div>
</div>
