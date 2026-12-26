<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ListDetail as ListDetailPrimitive,
    type ListDetailEmptyProps,
  } from '@hamur/ui-svelte/list-detail'
  import { listDetailEmptyClassName } from '../../styles/list-detail.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ListDetailEmptyProps & { class?: ClassValue } = $props()
</script>

<ListDetailPrimitive.Empty
  bind:ref
  data-slot="list-detail-empty"
  class={cn(listDetailEmptyClassName, className)}
  {...restProps}
/>
