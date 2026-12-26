<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { ListDetail as ListDetailPrimitive, type ListDetailItemProps } from '@hamur/ui-svelte/list-detail'
  import { listDetailItemClassName } from '../../styles/list-detail.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ListDetailItemProps & { class?: ClassValue } = $props()
</script>

<ListDetailPrimitive.Item
  bind:ref
  data-slot="list-detail-item"
  class={cn(listDetailItemClassName, className)}
  {...restProps}
/>
