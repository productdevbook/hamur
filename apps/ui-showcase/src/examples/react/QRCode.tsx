import { QrCode } from '@hamur/ui-react/qr-code'
import { play } from '../play'

export default function QRCodeExample() {
  return (
    <QrCode.Root className="qr-code" value="https://example.com/r/42" {...play('Root')}>
      <QrCode.Frame className="qr-code-frame" {...play('Frame')}>
        <QrCode.Pattern {...play('Pattern')} />
      </QrCode.Frame>
    </QrCode.Root>
  )
}
