<script setup lang="ts">
import { QrCode } from '@hamur/ui-vue/qr-code'
</script>

<template>
  <QrCode.Root class="qr-code" value="https://example.com/r/42">
    <QrCode.Frame class="qr-code-frame">
      <QrCode.Pattern />
    </QrCode.Frame>
    <div class="qr-code-actions">
      <QrCode.DownloadTrigger class="button" file-name="ticket-42">
        Download PNG
      </QrCode.DownloadTrigger>
      <QrCode.DownloadTrigger class="button" file-name="ticket-42" type="image/svg+xml">
        Download SVG
      </QrCode.DownloadTrigger>
    </div>
  </QrCode.Root>
</template>
