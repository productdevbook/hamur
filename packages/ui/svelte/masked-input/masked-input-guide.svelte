<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    MaskedInput as MaskedInputPrimitive,
    type MaskedInputGuideProps,
  } from '@hamur/ui-svelte/masked-input'
  import { maskedInputGuideClassName } from '../../styles/masked-input.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MaskedInputGuideProps & {
    class?: ClassValue
  } = $props()
</script>

<MaskedInputPrimitive.Guide
  bind:ref
  data-slot="masked-input-guide"
  class={cn(maskedInputGuideClassName, className)}
  {...restProps}
/>
