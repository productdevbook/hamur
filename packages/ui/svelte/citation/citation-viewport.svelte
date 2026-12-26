<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Citation as CitationPrimitive, type CitationViewportProps } from '@hamur/ui-svelte/citation'
  import { citationViewportClassName } from '../../styles/citation.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: CitationViewportProps & {
    class?: ClassValue
  } = $props()
</script>

<CitationPrimitive.Viewport
  bind:ref
  data-slot="citation-viewport"
  class={cn(citationViewportClassName, className)}
  {...restProps}
/>
