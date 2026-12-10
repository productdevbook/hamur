<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    SearchField as SearchFieldPrimitive,
    type SearchFieldRootProps,
  } from '@hamur/ui-svelte/search-field'
  import { searchFieldClassName } from '../../styles/search-field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SearchFieldRootProps & {
    class?: ClassValue
  } = $props()
</script>

<SearchFieldPrimitive.Root
  bind:ref
  data-slot="search-field"
  class={cn(searchFieldClassName, className)}
  {...restProps}
/>
