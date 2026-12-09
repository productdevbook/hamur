<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    FloatingPanel as FloatingPanelPrimitive,
    type FloatingPanelDescriptionProps,
  } from '@hamur/ui-svelte/floating-panel'
  import { floatingPanelDescriptionClassName } from '../../styles/floating-panel.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: FloatingPanelDescriptionProps & { class?: ClassValue } = $props()
</script>

<FloatingPanelPrimitive.Description
  bind:ref
  data-slot="floating-panel-description"
  class={cn(floatingPanelDescriptionClassName, className)}
  {...restProps}
/>
