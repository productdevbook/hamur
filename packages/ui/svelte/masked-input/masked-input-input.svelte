<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MaskedInput as MaskedInputPrimitive,
    type MaskedInputInputProps,
  } from '@hamur/ui-svelte/masked-input'
  import { maskedInputInputClassName } from '../../styles/masked-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MaskedInputInputProps & {
    ref?: HTMLElementTagNameMap['input'] | null
    class?: ClassValue
  } = $props()
</script>

<MaskedInputPrimitive.Input
  bind:ref
  data-slot="masked-input-input"
  class={cn(maskedInputInputClassName, className)}
  {...restProps}
/>
