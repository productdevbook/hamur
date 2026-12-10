import {
  QrCode,
  QrCodeDownloadTrigger,
  QrCodeFrame,
  QrCodeOverlay,
  QrCodePattern,
} from '@hamur/ui/react/qr-code'

export default function QrCodeDemo() {
  return (
    <QrCode value="https://example.com/r/42" errorCorrection="H">
      <QrCodeFrame>
        <QrCodePattern />
      </QrCodeFrame>
      <QrCodeOverlay>
        <svg viewBox="0 0 24 24" fill="currentColor">
          <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />
        </svg>
      </QrCodeOverlay>
      <QrCodeDownloadTrigger>Download PNG</QrCodeDownloadTrigger>
    </QrCode>
  )
}
