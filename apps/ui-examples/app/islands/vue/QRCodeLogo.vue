<script setup lang="ts">
import { QrCode } from '@hamur/ui-vue/qr-code'

const link = 'https://example.com/r/42'
</script>

<template>
  <QrCode.Root class="qr-code" :value="link" error-correction="H">
    <QrCode.Frame class="qr-code-frame">
      <QrCode.Pattern />
    </QrCode.Frame>
    <QrCode.Overlay class="qr-code-overlay">
      <svg width="24" height="24" viewBox="0 0 24 24">
        <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />
      </svg>
    </QrCode.Overlay>
  </QrCode.Root>
</template>
