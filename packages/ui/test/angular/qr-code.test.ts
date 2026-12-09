import '@angular/compiler'
import { afterEach, describe, it } from 'vitest'
import { buttonVariants } from '../../angular/button/button.ts'
import {
  QrCode,
  QrCodeDownloadTrigger,
  QrCodeFrame,
  QrCodeOverlay,
  QrCodePattern,
} from '../../angular/qr-code/qr-code.ts'
import * as styles from '../../styles/qr-code.ts'
import { cn } from '../../styles/utils.ts'
import { button, expectOverflow, expectQrCode, link, tooLong } from '../qr-code-fixture.ts'
import { renderTemplate } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [QrCode, QrCodeFrame, QrCodePattern, QrCodeOverlay, QrCodeDownloadTrigger]

const classNames = {
  root: cn(styles.qrCodeClassName, 'mt-7'),
  frame: styles.qrCodeFrameClassName,
  pattern: styles.qrCodePatternClassName,
  overlay: styles.qrCodeOverlayClassName,
  'download-trigger': cn(buttonVariants(button), styles.qrCodeDownloadTriggerClassName),
}

const template = (
  value: string,
) => `<div uiQrCode value="${value}" errorCorrection="H" [class]="'mt-7'">
  <svg uiQrCodeFrame><path uiQrCodePattern /></svg>
  <div uiQrCodeOverlay></div>
  <button uiQrCodeDownloadTrigger>Download PNG</button>
</div>`

describe('QrCode', () => {
  it('renders the Frame with the Pattern, the hidden Overlay and the outline DownloadTrigger', async () => {
    await renderTemplate(parts, template(link))
    await flush()
    expectQrCode(classNames)
  })

  it('marks every part and disables the DownloadTrigger past capacity', async () => {
    await renderTemplate(parts, template(tooLong))
    await flush()
    expectOverflow()
  })
})
