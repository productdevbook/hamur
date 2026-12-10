import { h } from 'vue'
import { afterEach, describe, it } from 'vitest'
import * as styles from '../../styles/qr-code.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../../vue/button'
import {
  QrCode,
  QrCodeDownloadTrigger,
  QrCodeFrame,
  QrCodeOverlay,
  QrCodePattern,
} from '../../vue/qr-code'
import { button, expectOverflow, expectQrCode, link, tooLong } from '../qr-code-fixture.ts'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

afterEach(unmountAll)

const classNames = {
  root: cn(styles.qrCodeClassName, 'mt-7'),
  frame: styles.qrCodeFrameClassName,
  pattern: styles.qrCodePatternClassName,
  overlay: styles.qrCodeOverlayClassName,
  'download-trigger': cn(buttonVariants(button), styles.qrCodeDownloadTriggerClassName),
}

const example = (value: string) => () =>
  h(QrCode, { class: 'mt-7', value, errorCorrection: 'H' }, () => [
    h(QrCodeFrame, null, () => h(QrCodePattern)),
    h(QrCodeOverlay),
    h(QrCodeDownloadTrigger, null, () => 'Download PNG'),
  ])

describe('QrCode', () => {
  it('renders the Frame with the Pattern, the hidden Overlay and the outline DownloadTrigger', async () => {
    await render(example(link))
    expectQrCode(classNames)
  })

  it('marks every part and disables the DownloadTrigger past capacity', async () => {
    await render(example(tooLong))
    expectOverflow()
  })
})
