<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MaskedInput as MaskedInputPrimitive,
    type MaskedInputRootProps,
  } from '@hamur/ui-svelte/masked-input'
  import { maskedInputClassName } from '../../styles/masked-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MaskedInputRootProps & {
    class?: ClassValue
  } = $props()
</script>

<MaskedInputPrimitive.Root
  bind:ref
  data-slot="masked-input"
  class={cn(maskedInputClassName, className)}
  {...restProps}
/>
