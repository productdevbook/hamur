<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    Fieldset as FieldsetPrimitive,
    type FieldsetLegendProps,
  } from '@hamur/ui-svelte/fieldset'
  import { fieldLegendClassName } from '../../styles/field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'legend',
    ...restProps
  }: FieldsetLegendProps & { class?: ClassValue; variant?: 'legend' | 'label' } = $props()
</script>

<FieldsetPrimitive.Legend
  bind:ref
  data-slot="field-legend"
  data-variant={variant}
  class={cn(fieldLegendClassName, className)}
  {...restProps}
/>
