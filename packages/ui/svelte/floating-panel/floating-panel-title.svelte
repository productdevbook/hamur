<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    FloatingPanel as FloatingPanelPrimitive,
    type FloatingPanelTitleProps,
  } from '@hamur/ui-svelte/floating-panel'
  import { floatingPanelTitleClassName } from '../../styles/floating-panel.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: FloatingPanelTitleProps & { class?: ClassValue } = $props()
</script>

<FloatingPanelPrimitive.Title
  bind:ref
  data-slot="floating-panel-title"
  class={cn(floatingPanelTitleClassName, className)}
  {...restProps}
/>
