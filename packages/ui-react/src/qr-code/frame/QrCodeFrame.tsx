'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { qrCodeParts } from '../root/QrCodeRoot'
import type { QrCodeRootState } from '../root/QrCodeRoot'

/**
 * The image of the code, named "QR code: " and the value unless given a name. Holds the Pattern;
 * CSS sizes it, and its `background-color` is the light colour.
 * Renders an `<svg>` element.
 *
 * Documentation: [Base UI QR Code](https://base-ui.com/react/components/qr-code)
 */
export const QrCodeFrame = qrCodeParts.Frame as React.FC<QrCodeFrame.Props>

export interface QrCodeFrameState extends QrCodeRootState {}

export interface QrCodeFrameProps extends BaseUIComponentProps<'svg', QrCodeFrameState> {}

export namespace QrCodeFrame {
  export type State = QrCodeFrameState
  export type Props = QrCodeFrameProps
}
