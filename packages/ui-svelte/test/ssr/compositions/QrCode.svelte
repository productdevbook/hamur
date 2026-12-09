<script lang="ts">
  import { QrCode } from '../../../src/qr-code'
</script>

<QrCode.Root value="https://example.com/r/42" errorCorrection="Q">
  <QrCode.Frame>
    <QrCode.Pattern />
  </QrCode.Frame>
  <QrCode.Overlay><img alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" /></QrCode.Overlay>
  <QrCode.DownloadTrigger><span aria-hidden="true">↓</span></QrCode.DownloadTrigger>
</QrCode.Root>
