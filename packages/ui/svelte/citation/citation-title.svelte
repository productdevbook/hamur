<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Citation as CitationPrimitive, type CitationTitleProps } from '@hamur/ui-svelte/citation'
  import { citationTitleClassName } from '../../styles/citation.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: CitationTitleProps & {
    class?: ClassValue
  } = $props()
</script>

<CitationPrimitive.Title
  bind:ref
  data-slot="citation-title"
  class={cn(citationTitleClassName, className)}
  {...restProps}
/>
