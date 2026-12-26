<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    TableOfContents as TableOfContentsPrimitive,
    type TableOfContentsLinkProps,
  } from '@hamur/ui-svelte/table-of-contents'
  import { tableOfContentsLinkClassName } from '../../styles/table-of-contents.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: TableOfContentsLinkProps & { class?: ClassValue } = $props()
</script>

<TableOfContentsPrimitive.Link
  bind:ref
  data-slot="table-of-contents-item-link"
  class={cn(tableOfContentsLinkClassName, className)}
  {...restProps}
/>
