<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Citation as CitationPrimitive, type CitationBackLinkProps } from '@hamur/ui-svelte/citation'
  import { citationBackLinkClassName } from '../../styles/citation.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: CitationBackLinkProps & {
    class?: ClassValue
  } = $props()
</script>

<CitationPrimitive.BackLink
  bind:ref
  data-slot="citation-back-link"
  class={cn(citationBackLinkClassName, className)}
  {...restProps}
/>
