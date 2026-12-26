<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    AlphabetIndex as AlphabetIndexPrimitive,
    type AlphabetIndexRootProps,
  } from '@hamur/ui-svelte/alphabet-index'
  import { alphabetIndexClassName } from '../../styles/alphabet-index.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AlphabetIndexRootProps & { class?: ClassValue } = $props()
</script>

<AlphabetIndexPrimitive.Root
  bind:ref
  data-slot="alphabet-index"
  class={cn(alphabetIndexClassName, className)}
  {...restProps}
/>
