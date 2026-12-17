<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Treegrid as TreegridPrimitive, type TreegridEmptyProps } from '@hamur/ui-svelte/treegrid'
  import { treegridEmptyClassName } from '../../styles/treegrid.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TreegridEmptyProps & {
    ref?: HTMLElementTagNameMap['tr'] | null
    class?: ClassValue
  } = $props()
</script>

<TreegridPrimitive.Empty
  bind:ref
  data-slot="treegrid-empty"
  class={cn(treegridEmptyClassName, className)}
  {...restProps}
/>
