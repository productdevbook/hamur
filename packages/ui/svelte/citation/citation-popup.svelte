<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Citation as CitationPrimitive, type CitationPopupProps } from '@hamur/ui-svelte/citation'
  import { citationPopupClassName } from '../../styles/citation.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: CitationPopupProps & {
    class?: ClassValue
  } = $props()
</script>

<CitationPrimitive.Popup
  bind:ref
  data-slot="citation-popup"
  class={cn(citationPopupClassName, className)}
  {...restProps}
/>
