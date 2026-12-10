<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    SignaturePad as SignaturePadPrimitive,
    type SignaturePadStrokesProps,
  } from '@hamur/ui-svelte/signature-pad'
  import { signaturePadStrokesClassName } from '../../styles/signature-pad.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SignaturePadStrokesProps & {
    class?: ClassValue
  } = $props()
</script>

<SignaturePadPrimitive.Strokes
  bind:ref
  data-slot="signature-pad-strokes"
  class={cn(signaturePadStrokesClassName, className)}
  {...restProps}
/>
