<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Citation as CitationPrimitive, type CitationListLinkProps } from '@hamur/ui-svelte/citation'
  import { citationListLinkClassName } from '../../styles/citation.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: CitationListLinkProps & {
    class?: ClassValue
  } = $props()
</script>

<CitationPrimitive.ListLink
  bind:ref
  data-slot="citation-list-link"
  class={cn(citationListLinkClassName, className)}
  {...restProps}
/>
