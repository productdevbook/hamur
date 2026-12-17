<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Popconfirm as PopconfirmPrimitive,
    type PopconfirmTitleProps,
  } from '@hamur/ui-svelte/popconfirm'
  import { popconfirmTitleClassName } from '../../styles/popconfirm.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: PopconfirmTitleProps & { class?: ClassValue } = $props()
</script>

<PopconfirmPrimitive.Title
  bind:ref
  data-slot="popconfirm-title"
  class={cn(popconfirmTitleClassName, className)}
  {...restProps}
/>
