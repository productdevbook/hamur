import { createSignal } from 'solid-js'
import { QrCode } from '@hamur/ui-solid/qr-code'

const short = 'https://example.com/r/42'
const long = `${short}#${'x'.repeat(2975)}`

export default function QRCodeOverflowExample() {
  const [value, setValue] = createSignal(short)
  return (
    <div class="stack">
      <QrCode.Root class="qr-code" value={value()}>
        <QrCode.Frame class="qr-code-frame">
          <QrCode.Pattern />
        </QrCode.Frame>
        <p class="muted qr-code-note">Too long for a QR code</p>
        <QrCode.DownloadTrigger class="button">Download PNG</QrCode.DownloadTrigger>
      </QrCode.Root>
      <button
        type="button"
        class="button"
        onClick={() => setValue(value() === short ? long : short)}
      >
        {value() === short ? 'Use a long text' : 'Use a short text'}
      </button>
      <p class="muted qr-code-log">{value().length} characters</p>
    </div>
  )
}
