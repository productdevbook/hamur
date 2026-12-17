<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Popconfirm as PopconfirmPrimitive,
    type PopconfirmPopupProps,
  } from '@hamur/ui-svelte/popconfirm'
  import { popconfirmPopupClassName } from '../../styles/popconfirm.ts'
  import { popoverContentClassName } from '../../styles/popover.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: PopconfirmPopupProps & { class?: ClassValue } = $props()
</script>

<PopconfirmPrimitive.Popup
  bind:ref
  data-slot="popconfirm-popup"
  class={cn(popoverContentClassName, popconfirmPopupClassName, className)}
  {...restProps}
/>
