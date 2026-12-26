<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    AlphabetIndex as AlphabetIndexPrimitive,
    type AlphabetIndexBubbleProps,
  } from '@hamur/ui-svelte/alphabet-index'
  import { alphabetIndexBubbleClassName } from '../../styles/alphabet-index.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AlphabetIndexBubbleProps & { class?: ClassValue } = $props()
</script>

<AlphabetIndexPrimitive.Bubble
  bind:ref
  data-slot="alphabet-index-bubble"
  class={cn(alphabetIndexBubbleClassName, className)}
  {...restProps}
/>
