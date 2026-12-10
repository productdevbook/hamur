'use client'
import type * as React from 'react'
import type { QrCodeDownloadType } from '@hamur/ui-dom'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { getChildrenText } from '../../utils/childrenText'
import { qrCodeParts } from '../root/QrCodeRoot'
import type { QrCodeRootState } from '../root/QrCodeRoot'

const Trigger = qrCodeParts.DownloadTrigger as React.FC<
  QrCodeDownloadTrigger.Props & { text: string }
>

/**
 * A button that downloads the symbol as a PNG or SVG file, in the colours the code is shown in.
 * Disabled while the value does not fit.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI QR Code](https://base-ui.com/react/components/qr-code)
 */
export function QrCodeDownloadTrigger(componentProps: QrCodeDownloadTrigger.Props) {
  return <Trigger {...componentProps} text={getChildrenText(componentProps.children)} />
}

export interface QrCodeDownloadTriggerState extends QrCodeRootState {
  /**
   * Whether the button is disabled: while the value does not fit.
   */
  disabled: boolean
}

export interface QrCodeDownloadTriggerProps
  extends
    NativeButtonProps,
    Omit<BaseUIComponentProps<'button', QrCodeDownloadTriggerState>, 'type'> {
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
}

export namespace QrCodeDownloadTrigger {
  export type State = QrCodeDownloadTriggerState
  export type Props = QrCodeDownloadTriggerProps
}
