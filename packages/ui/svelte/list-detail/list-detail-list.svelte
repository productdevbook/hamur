<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { ListDetail as ListDetailPrimitive, type ListDetailListProps } from '@hamur/ui-svelte/list-detail'
  import { listDetailListClassName } from '../../styles/list-detail.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ListDetailListProps & { class?: ClassValue } = $props()
</script>

<ListDetailPrimitive.List
  bind:ref
  data-slot="list-detail-list"
  class={cn(listDetailListClassName, className)}
  {...restProps}
/>
