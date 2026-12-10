<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { QrCode as QrCodePrimitive, type QrCodePatternProps } from '@hamur/ui-svelte/qr-code'
  import { qrCodePatternClassName } from '../../styles/qr-code.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: QrCodePatternProps & { class?: ClassValue } = $props()
</script>

<QrCodePrimitive.Pattern
  bind:ref
  data-slot="qr-code-pattern"
  class={cn(qrCodePatternClassName, className)}
  {...restProps}
/>
