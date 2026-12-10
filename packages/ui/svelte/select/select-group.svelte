<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Select as SelectPrimitive, type SelectGroupProps } from '@hamur/ui-svelte/select'
  import { selectGroupClassName } from '../../styles/select.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SelectGroupProps & { class?: ClassValue } = $props()
</script>

<SelectPrimitive.Group
  bind:ref
  data-slot="select-group"
  class={cn(selectGroupClassName, className)}
  {...restProps}
/>
