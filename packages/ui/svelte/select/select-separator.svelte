<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Select as SelectPrimitive, type SelectSeparatorProps } from '@hamur/ui-svelte/select'
  import { selectSeparatorClassName } from '../../styles/select.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SelectSeparatorProps & { class?: ClassValue } = $props()
</script>

<SelectPrimitive.Separator
  bind:ref
  data-slot="select-separator"
  class={cn(selectSeparatorClassName, className)}
  {...restProps}
/>
