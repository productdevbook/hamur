<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TableOfContents as TableOfContentsPrimitive,
    type TableOfContentsRootProps,
  } from '@hamur/ui-svelte/table-of-contents'
  import { tableOfContentsClassName } from '../../styles/table-of-contents.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TableOfContentsRootProps & { class?: ClassValue } = $props()
</script>

<TableOfContentsPrimitive.Root
  bind:ref
  data-slot="table-of-contents"
  class={cn(tableOfContentsClassName, className)}
  {...restProps}
/>
