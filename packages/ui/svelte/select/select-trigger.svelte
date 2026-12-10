<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Select as SelectPrimitive, type SelectTriggerProps } from '@hamur/ui-svelte/select'
  import { selectTriggerClassName, selectTriggerIconClassName } from '../../styles/select.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    size = 'default',
    children,
    ...restProps
  }: SelectTriggerProps & { class?: ClassValue; size?: 'sm' | 'default' } = $props()
</script>

<SelectPrimitive.Trigger
  bind:ref
  data-slot="select-trigger"
  data-size={size}
  class={cn(selectTriggerClassName, className)}
  {...restProps}
>
  {@render children?.()}<SelectPrimitive.Icon>
    {#snippet render(props)}
      <svg
        {...props}
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        class={selectTriggerIconClassName}
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    {/snippet}
  </SelectPrimitive.Icon>
</SelectPrimitive.Trigger>
