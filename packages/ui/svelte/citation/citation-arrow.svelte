<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Citation as CitationPrimitive, type CitationArrowProps } from '@hamur/ui-svelte/citation'
  import { citationArrowClassName } from '../../styles/citation.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: CitationArrowProps & {
    class?: ClassValue
  } = $props()
</script>

<CitationPrimitive.Arrow
  bind:ref
  data-slot="citation-arrow"
  class={cn(citationArrowClassName, className)}
  {...restProps}
/>
