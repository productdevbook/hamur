<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Popconfirm as PopconfirmPrimitive,
    type PopconfirmDescriptionProps,
  } from '@hamur/ui-svelte/popconfirm'
  import { popconfirmDescriptionClassName } from '../../styles/popconfirm.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: PopconfirmDescriptionProps & { class?: ClassValue } = $props()
</script>

<PopconfirmPrimitive.Description
  bind:ref
  data-slot="popconfirm-description"
  class={cn(popconfirmDescriptionClassName, className)}
  {...restProps}
/>
