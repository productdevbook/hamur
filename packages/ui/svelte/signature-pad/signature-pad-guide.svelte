<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    SignaturePad as SignaturePadPrimitive,
    type SignaturePadGuideProps,
  } from '@hamur/ui-svelte/signature-pad'
  import { signaturePadGuideClassName } from '../../styles/signature-pad.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: SignaturePadGuideProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<SignaturePadPrimitive.Guide
  bind:ref
  data-slot="signature-pad-guide"
  class={cn(signaturePadGuideClassName, className)}
  {...restProps}
/>
