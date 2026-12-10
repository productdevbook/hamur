<script lang="ts">
  import { Toggle } from '@hamur/ui-svelte/toggle'
  import { ToggleGroup } from '@hamur/ui-svelte/toggle-group'
  import { play } from '../play'

  let align = $state<string[]>(['left'])
  let styles = $state<string[]>([])
</script>

<div class="stack">
  <ToggleGroup
    class="toggle-group"
    value={align}
    aria-label="Alignment" {...play('ToggleGroup', { onValueChange: (next: string[]) => (align = next) })}
  >
    <Toggle class="toggle" value="left">Left</Toggle>
    <Toggle class="toggle" value="center">Center</Toggle>
    <Toggle class="toggle" value="right">Right</Toggle>
  </ToggleGroup>
  <ToggleGroup
    class="toggle-group"
    multiple
    aria-label="Text style" {...play('ToggleGroup', { onValueChange: (next: string[]) => (styles = next) })}
  >
    <Toggle class="toggle" value="bold">Bold</Toggle>
    <Toggle class="toggle" value="italic">Italic</Toggle>
    <Toggle class="toggle" value="underline" disabled>Underline</Toggle>
  </ToggleGroup>
  <p class="muted">Align: {align.join(', ') || 'none'}. Styles: {styles.join(', ') || 'none'}</p>
</div>
