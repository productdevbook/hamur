<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ListDetail as ListDetailPrimitive,
    type ListDetailDetailProps,
  } from '@hamur/ui-svelte/list-detail'
  import { listDetailDetailClassName } from '../../styles/list-detail.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ListDetailDetailProps & { class?: ClassValue } = $props()
</script>

<ListDetailPrimitive.Detail
  bind:ref
  data-slot="list-detail-detail"
  class={cn(listDetailDetailClassName, className)}
  {...restProps}
/>
