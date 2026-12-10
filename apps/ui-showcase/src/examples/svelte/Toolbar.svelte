<script lang="ts">
  import { Toolbar } from '@hamur/ui-svelte/toolbar'
  import { play } from '../play'

  let last = $state('nothing yet')
</script>

<div class="stack">
  <Toolbar.Root class="toolbar" aria-label="Formatting" {...play('Root')}>
    <Toolbar.Group class="toolbar-group" aria-label="Text style" {...play('Group')}>
      <Toolbar.Button class="toolbar-button" onclick={() => (last = 'Bold')} {...play('Button')}>Bold</Toolbar.Button>
      <Toolbar.Button class="toolbar-button" onclick={() => (last = 'Italic')} {...play('Button')}>Italic</Toolbar.Button>
    </Toolbar.Group>
    <Toolbar.Separator class="toolbar-separator" {...play('Separator')} />
    <Toolbar.Button class="toolbar-button" disabled onclick={() => (last = 'Strike')} {...play('Button')}>
      Strike
    </Toolbar.Button>
    <Toolbar.Separator class="toolbar-separator" {...play('Separator')} />
    <Toolbar.Input class="input toolbar-input" aria-label="Font size" value="14" {...play('Input')} />
    <Toolbar.Link class="toolbar-link" href="#toolbar" {...play('Link')}>Edited 51m ago</Toolbar.Link>
  </Toolbar.Root>
  <p class="muted">Last pressed: {last}</p>
</div>
