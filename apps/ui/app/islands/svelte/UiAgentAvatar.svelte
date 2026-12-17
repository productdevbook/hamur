<script lang="ts">
  import { AgentAvatar, AgentAvatarFace } from '@hamur/ui/svelte/agent-avatar/index.js'
  import { Button } from '@hamur/ui/svelte/button/index.js'

  const states = ['idle', 'listening', 'thinking', 'working', 'speaking', 'done', 'error', 'asleep']
  let state = $state('thinking')
</script>

<div class="flex flex-col items-center gap-4">
  <AgentAvatar {state} name="Researcher" announce={false}>
    <AgentAvatarFace />
  </AgentAvatar>
  <p class="text-sm text-muted-foreground">Researcher · {state}</p>
  <div class="flex flex-wrap justify-center gap-2">
    {#each states as next (next)}
      <Button
        size="sm"
        variant={state === next ? 'default' : 'outline'}
        aria-pressed={state === next}
        onclick={() => (state = next)}
      >
        {next}
      </Button>
    {/each}
  </div>
</div>
