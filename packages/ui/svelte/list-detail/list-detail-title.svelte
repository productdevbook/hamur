<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ListDetail as ListDetailPrimitive,
    type ListDetailTitleProps,
  } from '@hamur/ui-svelte/list-detail'
  import { listDetailTitleClassName } from '../../styles/list-detail.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ListDetailTitleProps & { class?: ClassValue } = $props()
</script>

<ListDetailPrimitive.Title
  bind:ref
  data-slot="list-detail-title"
  class={cn(listDetailTitleClassName, className)}
  {...restProps}
/>
