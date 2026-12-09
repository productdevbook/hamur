<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Select as SelectPrimitive, type SelectScrollArrowProps } from '@hamur/ui-svelte/select'
  import { selectScrollUpButtonClassName } from '../../styles/select.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SelectScrollArrowProps & { class?: ClassValue } = $props()
</script>

<SelectPrimitive.ScrollUpArrow
  bind:ref
  data-slot="select-scroll-up-button"
  class={cn(selectScrollUpButtonClassName, className)}
  {...restProps}
>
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
    <path d="m18 15-6-6-6 6" />
  </svg>
</SelectPrimitive.ScrollUpArrow>
