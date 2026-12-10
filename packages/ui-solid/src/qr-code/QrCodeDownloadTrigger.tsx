import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { qrCodePrimitive } from '@hamur/ui-dom/qr-code'
import type { QrCodeDownloadType } from '@hamur/ui-dom'
import type { PartProps } from '../internals/Element'
import { useRootInstance } from '../internals/primitive'
import { withChildrenText } from '../internals/triggerText'
import { qrCodeParts } from './QrCodeRoot'
import type { QrCodeRootState } from './QrCodeRoot'

/**
 * A button that downloads the symbol as a PNG or SVG file, in the colours the code is shown in.
 * Disabled while the value does not fit.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI QR Code](https://base-ui.com/react/components/qr-code)
 */
export function QrCodeDownloadTrigger(props: QrCodeDownloadTriggerProps): JSX.Element {
  const instance = useRootInstance(qrCodePrimitive, 'QrCode')
  return createComponent(
    qrCodeParts.DownloadTrigger,
    withChildrenText(props, instance, 'downloadTrigger') as never,
  )
}

export interface QrCodeDownloadTriggerState extends QrCodeRootState {
  /**
   * Whether the button is disabled: while the value does not fit.
   */
  disabled: boolean
}

export interface QrCodeDownloadTriggerProps
  extends
    PartProps<QrCodeDownloadTriggerState>,
    Omit<
      JSX.ButtonHTMLAttributes<HTMLButtonElement>,
      'class' | 'style' | 'ref' | 'children' | 'type' | 'aria-label' | 'aria-labelledby'
    > {
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  /**
   * The name of the downloaded file; the extension of `type` is added when missing.
   * @default 'qr-code'
   */
  fileName?: string | undefined
  /**
   * The file format.
   * @default 'image/png'
   */
  type?: QrCodeDownloadType | undefined
  /**
   * The CSS pixels per module of a PNG, an integer of at least 1.
   * @default 10
   */
  scale?: number | undefined
  /**
   * Whether the button stays focusable when disabled.
   * @default false
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace QrCodeDownloadTrigger {
  export type State = QrCodeDownloadTriggerState
  export type Props = QrCodeDownloadTriggerProps
}
