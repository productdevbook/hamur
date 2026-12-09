'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { qrCodeParts } from '../root/QrCodeRoot'
import type { QrCodeRootState } from '../root/QrCodeRoot'

/**
 * A logo or other content over the code, hidden from assistive technology. The modules under it
 * stay drawn, so use level `Q` or `H` with it.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI QR Code](https://base-ui.com/react/components/qr-code)
 */
export const QrCodeOverlay = qrCodeParts.Overlay as React.FC<QrCodeOverlay.Props>

export interface QrCodeOverlayState extends QrCodeRootState {}

export interface QrCodeOverlayProps extends BaseUIComponentProps<'div', QrCodeOverlayState> {}

export namespace QrCodeOverlay {
  export type State = QrCodeOverlayState
  export type Props = QrCodeOverlayProps
}
