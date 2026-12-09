<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    SearchField as SearchFieldPrimitive,
    type SearchFieldInputProps,
  } from '@hamur/ui-svelte/search-field'
  import { searchFieldInputClassName } from '../../styles/search-field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SearchFieldInputProps & {
    ref?: HTMLElementTagNameMap['input'] | null
    class?: ClassValue
  } = $props()
</script>

<SearchFieldPrimitive.Input
  bind:ref
  data-slot="search-field-input"
  class={cn(searchFieldInputClassName, className)}
  {...restProps}
/>
