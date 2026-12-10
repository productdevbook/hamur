import { QrCode } from '@hamur/ui-solid/qr-code'
import { play } from '../play'

export default function QRCodeExample() {
  return (
    <QrCode.Root class="qr-code" value="https://example.com/r/42" {...play('Root')}>
      <QrCode.Frame class="qr-code-frame" {...play('Frame')}>
        <QrCode.Pattern {...play('Pattern')} />
      </QrCode.Frame>
    </QrCode.Root>
  )
}
