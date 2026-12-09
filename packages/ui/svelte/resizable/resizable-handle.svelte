<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Splitter as SplitterPrimitive,
    type SplitterSeparatorProps,
  } from '@hamur/ui-svelte/splitter'
  import { resizableHandleClassName, resizableHandleGripClassName } from '../../styles/resizable.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    withHandle = false,
    ...restProps
  }: SplitterSeparatorProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
    withHandle?: boolean
  } = $props()
</script>

<SplitterPrimitive.Separator
  bind:ref
  data-slot="resizable-handle"
  class={cn(resizableHandleClassName, className)}
  {...restProps}
>
  {#if withHandle}
    <div class={resizableHandleGripClassName}></div>
  {/if}
</SplitterPrimitive.Separator>
