<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { ListDetail as ListDetailPrimitive, type ListDetailRootProps } from '@hamur/ui-svelte/list-detail'
  import { listDetailClassName } from '../../styles/list-detail.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ListDetailRootProps & { class?: ClassValue } = $props()
</script>

<ListDetailPrimitive.Root
  bind:ref
  data-slot="list-detail"
  class={cn(listDetailClassName, className)}
  {...restProps}
/>
