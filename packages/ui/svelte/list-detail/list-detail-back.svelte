<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { ListDetail as ListDetailPrimitive, type ListDetailBackProps } from '@hamur/ui-svelte/list-detail'
  import { listDetailBackClassName } from '../../styles/list-detail.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ListDetailBackProps & { class?: ClassValue } = $props()
</script>

<ListDetailPrimitive.Back
  bind:ref
  data-slot="list-detail-back"
  class={cn(listDetailBackClassName, className)}
  {...restProps}
/>
