<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Citation as CitationPrimitive, type CitationStatusProps } from '@hamur/ui-svelte/citation'
  import { citationStatusClassName } from '../../styles/citation.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: CitationStatusProps & {
    class?: ClassValue
  } = $props()
</script>

<CitationPrimitive.Status
  bind:ref
  data-slot="citation-status"
  class={cn(citationStatusClassName, className)}
  {...restProps}
/>
