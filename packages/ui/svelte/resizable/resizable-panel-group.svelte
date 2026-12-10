<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Splitter as SplitterPrimitive,
    type SplitterRootProps,
  } from '@hamur/ui-svelte/splitter'
  import { resizablePanelGroupClassName } from '../../styles/resizable.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SplitterRootProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<SplitterPrimitive.Root
  bind:ref
  data-slot="resizable-panel-group"
  class={cn(resizablePanelGroupClassName, className)}
  {...restProps}
/>
