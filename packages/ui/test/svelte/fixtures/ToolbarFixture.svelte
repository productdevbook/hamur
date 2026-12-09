<script lang="ts">
  import {
    Toolbar,
    ToolbarButton,
    ToolbarGroup,
    ToolbarSeparator,
  } from '../../../svelte/toolbar'

  let { orientation }: { orientation?: 'horizontal' | 'vertical' } = $props()
</script>

<Toolbar {orientation}>
  <ToolbarGroup>
    <ToolbarButton>Bold</ToolbarButton>
    <ToolbarButton>Italic</ToolbarButton>
  </ToolbarGroup>
  <ToolbarSeparator />
</Toolbar>
