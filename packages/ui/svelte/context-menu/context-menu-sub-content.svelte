<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { contextMenuSubContentClassName } from '../../styles/context-menu.ts'
  import ContextMenuContent from './context-menu-content.svelte'

  // As in React, a `class` given here replaces the sub-menu's own `shadow-lg`.
  let { ref = $bindable(null), ...restProps }: ComponentProps<typeof ContextMenuContent> = $props()
</script>

<ContextMenuContent
  bind:ref
  data-slot="context-menu-sub-content"
  class={contextMenuSubContentClassName}
  side="right"
  {...restProps}
/>
