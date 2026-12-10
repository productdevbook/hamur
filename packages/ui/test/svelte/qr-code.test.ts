import { afterEach, describe, it } from 'vitest'
import * as styles from '../../styles/qr-code.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../../svelte/button'
import { button, expectOverflow, expectQrCode, link, tooLong } from '../qr-code-fixture.ts'
import QrCodeFixture from './fixtures/QrCodeFixture.svelte'
import { mount, unmountAll } from './mount.ts'

afterEach(unmountAll)

const classNames = {
  root: cn(styles.qrCodeClassName, 'mt-7'),
  frame: styles.qrCodeFrameClassName,
  pattern: styles.qrCodePatternClassName,
  overlay: styles.qrCodeOverlayClassName,
  'download-trigger': cn(buttonVariants(button), styles.qrCodeDownloadTriggerClassName),
}

describe('QrCode', () => {
  it('renders the Frame with the Pattern, the hidden Overlay and the outline DownloadTrigger', async () => {
    await mount(QrCodeFixture, { value: link })
    expectQrCode(classNames)
  })

  it('marks every part and disables the DownloadTrigger past capacity', async () => {
    await mount(QrCodeFixture, { value: tooLong })
    expectOverflow()
  })
})
