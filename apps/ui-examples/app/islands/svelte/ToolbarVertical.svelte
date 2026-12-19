<script lang="ts">
  import { Toolbar } from '@hamur/ui-svelte/toolbar'
  import { play } from './_play'

  const TOOLS = ['Select', 'Pen', 'Eraser']
  const ZOOM = ['Zoom in', 'Zoom out']
  let last = $state('nothing yet')
</script>

<div class="stack">
  <Toolbar.Root
    class="toolbar toolbar-vertical"
    aria-label="Drawing tools"
    orientation="vertical"
    {...play('Root')}
  >
    <Toolbar.Group class="toolbar-group" aria-label="Tools" {...play('Group')}>
      {#each TOOLS as name (name)}
        <Toolbar.Button class="toolbar-button" onclick={() => (last = name)} {...play('Button')}>{name}</Toolbar.Button>
      {/each}
    </Toolbar.Group>
    <Toolbar.Separator class="toolbar-separator" {...play('Separator')} />
    {#each ZOOM as name (name)}
      <Toolbar.Button class="toolbar-button" onclick={() => (last = name)} {...play('Button')}>{name}</Toolbar.Button>
    {/each}
  </Toolbar.Root>
  <p class="muted">Last pressed: {last}</p>
</div>
