<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Select as SelectPrimitive, type SelectItemProps } from '@hamur/ui-svelte/select'
  import {
    selectIconClassName,
    selectItemClassName,
    selectItemIndicatorClassName,
    selectItemTextClassName,
  } from '../../styles/select.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: SelectItemProps & { class?: ClassValue } = $props()
</script>

<SelectPrimitive.Item
  bind:ref
  data-slot="select-item"
  class={cn(selectItemClassName, className)}
  {...restProps}
>
  <SelectPrimitive.ItemText class={selectItemTextClassName}>
    {@render children?.()}
  </SelectPrimitive.ItemText><SelectPrimitive.ItemIndicator class={selectItemIndicatorClassName}>
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={selectIconClassName}
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  </SelectPrimitive.ItemIndicator>
</SelectPrimitive.Item>
