<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { QrCode as QrCodePrimitive } from '@hamur/ui-vue/qr-code'
import { qrCodeClassName } from '../../styles/qr-code.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{
  class?: HTMLAttributes['class']
  value: string
}>()
</script>

<template>
  <QrCodePrimitive.Root
    :value="value"
    data-slot="qr-code"
    :class="cn(qrCodeClassName, props.class)"
  >
    <slot />
  </QrCodePrimitive.Root>
</template>
