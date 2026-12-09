<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { QrCode as QrCodePrimitive, type QrCodeRootProps } from '@hamur/ui-svelte/qr-code'
  import { qrCodeClassName } from '../../styles/qr-code.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: QrCodeRootProps & { class?: ClassValue } = $props()
</script>

<QrCodePrimitive.Root
  bind:ref
  data-slot="qr-code"
  class={cn(qrCodeClassName, className)}
  {...restProps}
/>
