<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    AlphabetIndex as AlphabetIndexPrimitive,
    type AlphabetIndexItemProps,
  } from '@hamur/ui-svelte/alphabet-index'
  import { alphabetIndexItemClassName } from '../../styles/alphabet-index.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AlphabetIndexItemProps & { class?: ClassValue } = $props()
</script>

<AlphabetIndexPrimitive.Item
  bind:ref
  data-slot="alphabet-index-item"
  class={cn(alphabetIndexItemClassName, className)}
  {...restProps}
/>
