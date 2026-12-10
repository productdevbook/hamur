<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { QrCode as QrCodePrimitive } from '@hamur/ui-vue/qr-code'
import { qrCodeDownloadTriggerClassName } from '../../styles/qr-code.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  }>(),
  { variant: 'outline', size: 'default' },
)
</script>

<template>
  <QrCodePrimitive.DownloadTrigger
    data-slot="qr-code-download-trigger"
    :class="cn(buttonVariants({ variant, size }), qrCodeDownloadTriggerClassName, props.class)"
  >
    <slot />
  </QrCodePrimitive.DownloadTrigger>
</template>
