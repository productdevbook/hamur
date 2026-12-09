<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import {
    QrCode as QrCodePrimitive,
    type QrCodeDownloadTriggerProps,
  } from '@hamur/ui-svelte/qr-code'
  import { qrCodeDownloadTriggerClassName } from '../../styles/qr-code.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'default',
    ...restProps
  }: QrCodeDownloadTriggerProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<QrCodePrimitive.DownloadTrigger
  bind:ref
  data-slot="qr-code-download-trigger"
  class={cn(buttonVariants({ variant, size }), qrCodeDownloadTriggerClassName, className)}
  {...restProps}
/>
