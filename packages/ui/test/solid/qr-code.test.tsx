import { afterEach, describe, it } from 'vitest'
import { buttonVariants } from '../../solid/button.tsx'
import {
  QrCode,
  QrCodeDownloadTrigger,
  QrCodeFrame,
  QrCodeOverlay,
  QrCodePattern,
} from '../../solid/qr-code.tsx'
import * as styles from '../../styles/qr-code.ts'
import { cn } from '../../styles/utils.ts'
import { button, expectOverflow, expectQrCode, link, tooLong } from '../qr-code-fixture.ts'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

const classNames = {
  root: cn(styles.qrCodeClassName, 'mt-7'),
  frame: styles.qrCodeFrameClassName,
  pattern: styles.qrCodePatternClassName,
  overlay: styles.qrCodeOverlayClassName,
  'download-trigger': cn(buttonVariants(button), styles.qrCodeDownloadTriggerClassName),
}

function Example(props: { value: string }) {
  return (
    <QrCode class="mt-7" value={props.value} errorCorrection="H">
      <QrCodeFrame>
        <QrCodePattern />
      </QrCodeFrame>
      <QrCodeOverlay />
      <QrCodeDownloadTrigger>Download PNG</QrCodeDownloadTrigger>
    </QrCode>
  )
}

describe('QrCode', () => {
  it('renders the Frame with the Pattern, the hidden Overlay and the outline DownloadTrigger', async () => {
    await render(() => <Example value={link} />)
    expectQrCode(classNames)
  })

  it('marks every part and disables the DownloadTrigger past capacity', async () => {
    await render(() => <Example value={tooLong} />)
    expectOverflow()
  })
})
