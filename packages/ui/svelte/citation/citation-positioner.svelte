<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Citation as CitationPrimitive, type CitationPositionerProps } from '@hamur/ui-svelte/citation'
  import { citationPositionerClassName } from '../../styles/citation.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: CitationPositionerProps & {
    class?: ClassValue
  } = $props()
</script>

<CitationPrimitive.Positioner
  bind:ref
  data-slot="citation-positioner"
  class={cn(citationPositionerClassName, className)}
  {...restProps}
/>
