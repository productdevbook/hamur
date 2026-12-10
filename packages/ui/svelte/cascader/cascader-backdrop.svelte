<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Cascader as CascaderPrimitive,
    type CascaderBackdropProps,
  } from '@hamur/ui-svelte/cascader'
  import { cascaderBackdropClassName } from '../../styles/cascader.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CascaderBackdropProps & {
    class?: ClassValue
  } = $props()
</script>

<CascaderPrimitive.Backdrop
  bind:ref
  data-slot="cascader-backdrop"
  class={cn(cascaderBackdropClassName, className)}
  {...restProps}
/>
