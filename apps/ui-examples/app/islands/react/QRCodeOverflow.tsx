import * as React from 'react'
import { QrCode } from '@hamur/ui-react/qr-code'

const short = 'https://example.com/r/42'
const long = `${short}#${'x'.repeat(2975)}`

export default function QRCodeOverflowExample() {
  const [value, setValue] = React.useState(short)
  return (
    <div className="stack">
      <QrCode.Root className="qr-code" value={value}>
        <QrCode.Frame className="qr-code-frame">
          <QrCode.Pattern />
        </QrCode.Frame>
        <p className="muted qr-code-note">Too long for a QR code</p>
        <QrCode.DownloadTrigger className="button">Download PNG</QrCode.DownloadTrigger>
      </QrCode.Root>
      <button
        type="button"
        className="button"
        onClick={() => setValue(value === short ? long : short)}
      >
        {value === short ? 'Use a long text' : 'Use a short text'}
      </button>
      <p className="muted qr-code-log">{value.length} characters</p>
    </div>
  )
}
