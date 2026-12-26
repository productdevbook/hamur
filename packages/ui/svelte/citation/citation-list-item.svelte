<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Citation as CitationPrimitive, type CitationListItemProps } from '@hamur/ui-svelte/citation'
  import { citationListItemClassName } from '../../styles/citation.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: CitationListItemProps & {
    class?: ClassValue
  } = $props()
</script>

<CitationPrimitive.ListItem
  bind:ref
  data-slot="citation-list-item"
  class={cn(citationListItemClassName, className)}
  {...restProps}
/>
