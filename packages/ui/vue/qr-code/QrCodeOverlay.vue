<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { QrCode as QrCodePrimitive } from '@hamur/ui-vue/qr-code'
import { qrCodeOverlayClassName } from '../../styles/qr-code.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <QrCodePrimitive.Overlay
    data-slot="qr-code-overlay"
    :class="cn(qrCodeOverlayClassName, props.class)"
  >
    <slot />
  </QrCodePrimitive.Overlay>
</template>
