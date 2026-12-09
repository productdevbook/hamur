<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    FloatingPanel as FloatingPanelPrimitive,
    type FloatingPanelDragHandleProps,
  } from '@hamur/ui-svelte/floating-panel'
  import { floatingPanelDragHandleClassName } from '../../styles/floating-panel.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: FloatingPanelDragHandleProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['div'] | null } = $props()
</script>

<FloatingPanelPrimitive.DragHandle
  bind:ref
  data-slot="floating-panel-drag-handle"
  class={cn(floatingPanelDragHandleClassName, className)}
  {...restProps}
/>
