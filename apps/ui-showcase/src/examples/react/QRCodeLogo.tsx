import { QrCode } from '@hamur/ui-react/qr-code'

export default function QRCodeLogoExample() {
  return (
    <QrCode.Root className="qr-code" value="https://example.com/r/42" errorCorrection="H">
      <QrCode.Frame className="qr-code-frame">
        <QrCode.Pattern />
      </QrCode.Frame>
      <QrCode.Overlay className="qr-code-overlay">
        <svg width="24" height="24" viewBox="0 0 24 24">
          <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />
        </svg>
      </QrCode.Overlay>
    </QrCode.Root>
  )
}
