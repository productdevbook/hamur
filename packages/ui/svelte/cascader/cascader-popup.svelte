<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Cascader as CascaderPrimitive,
    type CascaderPopupProps,
  } from '@hamur/ui-svelte/cascader'
  import { cascaderPopupClassName } from '../../styles/cascader.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CascaderPopupProps & {
    class?: ClassValue
  } = $props()
</script>

<CascaderPrimitive.Popup
  bind:ref
  data-slot="cascader-popup"
  class={cn(cascaderPopupClassName, className)}
  {...restProps}
/>
