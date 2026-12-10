<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Select as SelectPrimitive, type SelectValueProps } from '@hamur/ui-svelte/select'
  import { selectValueClassName } from '../../styles/select.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SelectValueProps & { class?: ClassValue } = $props()
</script>

<SelectPrimitive.Value
  bind:ref
  data-slot="select-value"
  class={cn(selectValueClassName, className)}
  {...restProps}
/>
