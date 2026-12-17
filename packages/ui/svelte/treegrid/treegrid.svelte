<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Treegrid as TreegridPrimitive, type TreegridRootProps } from '@hamur/ui-svelte/treegrid'
  import { treegridClassName } from '../../styles/treegrid.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TreegridRootProps & {
    ref?: HTMLElementTagNameMap['table'] | null
    class?: ClassValue
  } = $props()
</script>

<TreegridPrimitive.Root
  bind:ref
  data-slot="treegrid"
  class={cn(treegridClassName, className)}
  {...restProps}
/>
