<script lang="ts">
  import {
    QrCode,
    QrCodeDownloadTrigger,
    QrCodeFrame,
    QrCodeOverlay,
    QrCodePattern,
  } from '../../../svelte/qr-code'

  let { value }: { value: string } = $props()
</script>

<QrCode class="mt-7" {value} errorCorrection="H">
  <QrCodeFrame>
    <QrCodePattern />
  </QrCodeFrame>
  <QrCodeOverlay />
  <QrCodeDownloadTrigger>Download PNG</QrCodeDownloadTrigger>
</QrCode>
