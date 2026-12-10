<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Fieldset as FieldsetPrimitive, type FieldsetRootProps } from '@hamur/ui-svelte/fieldset'
  import { fieldSetClassName } from '../../styles/field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: FieldsetRootProps & { class?: ClassValue } = $props()
</script>

<FieldsetPrimitive.Root
  bind:ref
  data-slot="field-set"
  class={cn(fieldSetClassName, className)}
  {...restProps}
/>
