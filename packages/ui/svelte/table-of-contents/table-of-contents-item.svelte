<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TableOfContents as TableOfContentsPrimitive,
    type TableOfContentsItemProps,
  } from '@hamur/ui-svelte/table-of-contents'
  import { tableOfContentsItemClassName } from '../../styles/table-of-contents.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TableOfContentsItemProps & { class?: ClassValue } = $props()
</script>

<TableOfContentsPrimitive.Item
  bind:ref
  data-slot="table-of-contents-item"
  class={cn(tableOfContentsItemClassName, className)}
  {...restProps}
/>
