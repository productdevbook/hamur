<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Combobox as ComboboxPrimitive, type ComboboxLabelProps } from '@hamur/ui-svelte/combobox'
  import { comboboxTriggerLabelClassName } from '../../styles/combobox.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComboboxLabelProps & { class?: ClassValue } = $props()
</script>

<ComboboxPrimitive.Label
  bind:ref
  data-slot="combobox-trigger-label"
  class={cn(comboboxTriggerLabelClassName, className)}
  {...restProps}
/>
