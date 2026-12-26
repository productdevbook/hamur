<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TableOfContents as TableOfContentsPrimitive,
    type TableOfContentsListProps,
  } from '@hamur/ui-svelte/table-of-contents'
  import { tableOfContentsListClassName } from '../../styles/table-of-contents.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TableOfContentsListProps & { class?: ClassValue } = $props()
</script>

<TableOfContentsPrimitive.List
  bind:ref
  data-slot="table-of-contents-list"
  class={cn(tableOfContentsListClassName, className)}
  {...restProps}
/>
