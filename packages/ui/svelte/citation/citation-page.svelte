<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Citation as CitationPrimitive, type CitationPageProps } from '@hamur/ui-svelte/citation'
  import { citationPageClassName } from '../../styles/citation.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: CitationPageProps & {
    class?: ClassValue
  } = $props()
</script>

<CitationPrimitive.Page
  bind:ref
  data-slot="citation-page"
  class={cn(citationPageClassName, className)}
  {...restProps}
/>
