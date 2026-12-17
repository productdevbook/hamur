<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Popconfirm as PopconfirmPrimitive,
    type PopconfirmArrowProps,
  } from '@hamur/ui-svelte/popconfirm'
  import { popconfirmArrowClassName } from '../../styles/popconfirm.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: PopconfirmArrowProps & { class?: ClassValue } = $props()
</script>

<PopconfirmPrimitive.Arrow
  bind:ref
  data-slot="popconfirm-arrow"
  class={cn(popconfirmArrowClassName, className)}
  {...restProps}
/>
