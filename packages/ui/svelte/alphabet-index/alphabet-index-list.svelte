<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    AlphabetIndex as AlphabetIndexPrimitive,
    type AlphabetIndexListProps,
  } from '@hamur/ui-svelte/alphabet-index'
  import { alphabetIndexListClassName } from '../../styles/alphabet-index.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AlphabetIndexListProps & { class?: ClassValue } = $props()
</script>

<AlphabetIndexPrimitive.List
  bind:ref
  data-slot="alphabet-index-list"
  class={cn(alphabetIndexListClassName, className)}
  {...restProps}
/>
