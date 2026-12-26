<script lang="ts" module>
  import {
    checkboxCheckClassName,
    checkboxClassName,
    checkboxDashClassName,
    checkboxIndicatorClassName,
  } from '../../styles/checkbox.ts'
</script>

<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Checkbox as CheckboxPrimitive, type CheckboxRootProps } from '@hamur/ui-svelte/checkbox'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CheckboxRootProps & { class?: ClassValue } = $props()
</script>

<CheckboxPrimitive.Root
  bind:ref
  data-slot="checkbox"
  class={cn(checkboxClassName, className)}
  {...restProps}
>
  <CheckboxPrimitive.Indicator data-slot="checkbox-indicator" class={checkboxIndicatorClassName}>
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path class={checkboxCheckClassName} d="M20 6 9 17l-5-5" />
      <path class={checkboxDashClassName} d="M5 12h14" />
    </svg>
  </CheckboxPrimitive.Indicator>
</CheckboxPrimitive.Root>
