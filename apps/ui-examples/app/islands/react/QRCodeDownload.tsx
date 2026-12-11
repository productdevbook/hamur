import { QrCode } from '@hamur/ui-react/qr-code'

export default function QRCodeDownloadExample() {
  return (
    <QrCode.Root className="qr-code" value="https://example.com/r/42">
      <QrCode.Frame className="qr-code-frame">
        <QrCode.Pattern />
      </QrCode.Frame>
      <div className="qr-code-actions">
        <QrCode.DownloadTrigger className="button" fileName="ticket-42">
          Download PNG
        </QrCode.DownloadTrigger>
        <QrCode.DownloadTrigger className="button" fileName="ticket-42" type="image/svg+xml">
          Download SVG
        </QrCode.DownloadTrigger>
      </div>
    </QrCode.Root>
  )
}
