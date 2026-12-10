<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    SignaturePad as SignaturePadPrimitive,
    type SignaturePadControlProps,
  } from '@hamur/ui-svelte/signature-pad'
  import { signaturePadControlClassName } from '../../styles/signature-pad.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SignaturePadControlProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<SignaturePadPrimitive.Control
  bind:ref
  data-slot="signature-pad-control"
  class={cn(signaturePadControlClassName, className)}
  {...restProps}
/>
