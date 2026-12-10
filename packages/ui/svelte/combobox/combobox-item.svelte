<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Combobox as ComboboxPrimitive, type ComboboxItemProps } from '@hamur/ui-svelte/combobox'
  import {
    comboboxIconClassName,
    comboboxItemClassName,
    comboboxItemIndicatorClassName,
  } from '../../styles/combobox.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: ComboboxItemProps & { class?: ClassValue } = $props()
</script>

<ComboboxPrimitive.Item
  bind:ref
  data-slot="combobox-item"
  class={cn(comboboxItemClassName, className)}
  {...restProps}
>
  {@render children?.()}<ComboboxPrimitive.ItemIndicator class={comboboxItemIndicatorClassName}>
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={comboboxIconClassName}
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  </ComboboxPrimitive.ItemIndicator>
</ComboboxPrimitive.Item>
