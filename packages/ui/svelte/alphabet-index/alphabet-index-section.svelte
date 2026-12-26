<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    AlphabetIndex as AlphabetIndexPrimitive,
    type AlphabetIndexSectionProps,
  } from '@hamur/ui-svelte/alphabet-index'
  import { alphabetIndexSectionClassName } from '../../styles/alphabet-index.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AlphabetIndexSectionProps & { class?: ClassValue } = $props()
</script>

<AlphabetIndexPrimitive.Section
  bind:ref
  data-slot="alphabet-index-section"
  class={cn(alphabetIndexSectionClassName, className)}
  {...restProps}
/>
