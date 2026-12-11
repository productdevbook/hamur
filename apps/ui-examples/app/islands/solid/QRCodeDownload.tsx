import { QrCode } from '@hamur/ui-solid/qr-code'

export default function QRCodeDownloadExample() {
  return (
    <QrCode.Root class="qr-code" value="https://example.com/r/42">
      <QrCode.Frame class="qr-code-frame">
        <QrCode.Pattern />
      </QrCode.Frame>
      <div class="qr-code-actions">
        <QrCode.DownloadTrigger class="button" fileName="ticket-42">
          Download PNG
        </QrCode.DownloadTrigger>
        <QrCode.DownloadTrigger class="button" fileName="ticket-42" type="image/svg+xml">
          Download SVG
        </QrCode.DownloadTrigger>
      </div>
    </QrCode.Root>
  )
}
