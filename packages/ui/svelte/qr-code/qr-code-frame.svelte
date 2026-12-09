<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { QrCode as QrCodePrimitive, type QrCodeFrameProps } from '@hamur/ui-svelte/qr-code'
  import { qrCodeFrameClassName } from '../../styles/qr-code.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: QrCodeFrameProps & { class?: ClassValue } = $props()
</script>

<QrCodePrimitive.Frame
  bind:ref
  data-slot="qr-code-frame"
  class={cn(qrCodeFrameClassName, className)}
  {...restProps}
/>
