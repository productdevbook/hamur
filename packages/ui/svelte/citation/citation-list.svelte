<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Citation as CitationPrimitive, type CitationListProps } from '@hamur/ui-svelte/citation'
  import { citationListClassName } from '../../styles/citation.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: CitationListProps & {
    class?: ClassValue
  } = $props()
</script>

<CitationPrimitive.List
  bind:ref
  data-slot="citation-list"
  class={cn(citationListClassName, className)}
  {...restProps}
/>
