<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Treegrid as TreegridPrimitive, type TreegridCheckboxIndicatorProps } from '@hamur/ui-svelte/treegrid'
  import { treegridCheckboxCheckClassName, treegridCheckboxIndicatorClassName, treegridCheckboxMinusClassName } from '../../styles/treegrid.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: TreegridCheckboxIndicatorProps & {
    ref?: HTMLElementTagNameMap['span'] | null
    class?: ClassValue
  } = $props()
</script>

<TreegridPrimitive.CheckboxIndicator
  bind:ref
  data-slot="treegrid-checkbox-indicator"
  class={cn(treegridCheckboxIndicatorClassName, className)}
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
      class={treegridCheckboxCheckClassName}
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={treegridCheckboxMinusClassName}
    >
      <path d="M5 12h14" />
    </svg>
  {/if}
</TreegridPrimitive.CheckboxIndicator>
