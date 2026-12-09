<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    FloatingPanel as FloatingPanelPrimitive,
    type FloatingPanelBodyProps,
  } from '@hamur/ui-svelte/floating-panel'
  import { floatingPanelBodyClassName } from '../../styles/floating-panel.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: FloatingPanelBodyProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['div'] | null } = $props()
</script>

<FloatingPanelPrimitive.Body
  bind:ref
  data-slot="floating-panel-body"
  class={cn(floatingPanelBodyClassName, className)}
  {...restProps}
/>
