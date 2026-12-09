<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Combobox as ComboboxPrimitive,
    type ComboboxTriggerProps,
  } from '@hamur/ui-svelte/combobox'
  import { comboboxTriggerClassName, comboboxTriggerIconClassName } from '../../styles/combobox.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: ComboboxTriggerProps & { class?: ClassValue } = $props()
</script>

<ComboboxPrimitive.Trigger
  bind:ref
  data-slot="combobox-trigger"
  class={cn(comboboxTriggerClassName, className)}
  {...restProps}
>
  {@render children?.()}<svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    class={comboboxTriggerIconClassName}
  >
    <path d="m6 9 6 6 6-6" />
  </svg>
</ComboboxPrimitive.Trigger>
