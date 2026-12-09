<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    FloatingPanel as FloatingPanelPrimitive,
    type FloatingPanelPopupProps,
  } from '@hamur/ui-svelte/floating-panel'
  import { floatingPanelPopupClassName } from '../../styles/floating-panel.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: FloatingPanelPopupProps & { class?: ClassValue } = $props()
</script>

<FloatingPanelPrimitive.Popup
  bind:ref
  data-slot="floating-panel-popup"
  class={cn(floatingPanelPopupClassName, className)}
  {...restProps}
/>
