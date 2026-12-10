<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    SearchField as SearchFieldPrimitive,
    type SearchFieldIconProps,
  } from '@hamur/ui-svelte/search-field'
  import { searchFieldIconClassName, searchFieldIconSvgClassName } from '../../styles/search-field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: SearchFieldIconProps & {
    class?: ClassValue
  } = $props()
</script>

<SearchFieldPrimitive.Icon
  bind:ref
  data-slot="search-field-icon"
  class={cn(searchFieldIconClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={searchFieldIconSvgClassName}
    >
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  {/if}
</SearchFieldPrimitive.Icon>
