<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    SignaturePad as SignaturePadPrimitive,
    type SignaturePadRootProps,
  } from '@hamur/ui-svelte/signature-pad'
  import { signaturePadClassName } from '../../styles/signature-pad.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SignaturePadRootProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<SignaturePadPrimitive.Root
  bind:ref
  data-slot="signature-pad"
  class={cn(signaturePadClassName, className)}
  {...restProps}
/>
