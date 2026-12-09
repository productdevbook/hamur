<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Select as SelectPrimitive, type SelectGroupLabelProps } from '@hamur/ui-svelte/select'
  import { selectLabelClassName } from '../../styles/select.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SelectGroupLabelProps & { class?: ClassValue } = $props()
</script>

<SelectPrimitive.GroupLabel
  bind:ref
  data-slot="select-label"
  class={cn(selectLabelClassName, className)}
  {...restProps}
/>
