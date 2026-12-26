<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Citation as CitationPrimitive, type CitationPortalProps } from '@hamur/ui-svelte/citation'
  import { citationPortalClassName } from '../../styles/citation.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: CitationPortalProps & {
    class?: ClassValue
  } = $props()
</script>

<CitationPrimitive.Portal
  bind:ref
  data-slot="citation-portal"
  class={cn(citationPortalClassName, className)}
  {...restProps}
/>
