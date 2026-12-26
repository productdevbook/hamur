<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Select as SelectPrimitive, type SelectLabelProps } from '@hamur/ui-svelte/select'
  import { selectTriggerLabelClassName } from '../../styles/select.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SelectLabelProps & { class?: ClassValue } = $props()
</script>

<SelectPrimitive.Label
  bind:ref
  data-slot="select-trigger-label"
  class={cn(selectTriggerLabelClassName, className)}
  {...restProps}
/>
