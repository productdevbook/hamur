<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { QrCode as QrCodePrimitive, type QrCodeOverlayProps } from '@hamur/ui-svelte/qr-code'
  import { qrCodeOverlayClassName } from '../../styles/qr-code.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: QrCodeOverlayProps & { class?: ClassValue } = $props()
</script>

<QrCodePrimitive.Overlay
  bind:ref
  data-slot="qr-code-overlay"
  class={cn(qrCodeOverlayClassName, className)}
  {...restProps}
/>
