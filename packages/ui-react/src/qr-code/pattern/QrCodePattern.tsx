'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { qrCodeParts } from '../root/QrCodeRoot'
import type { QrCodeRootState } from '../root/QrCodeRoot'

/**
 * The dark modules, filled with `currentColor`. Place it inside the Frame.
 * Renders a `<path>` element.
 *
 * Documentation: [Base UI QR Code](https://base-ui.com/react/components/qr-code)
 */
export const QrCodePattern = qrCodeParts.Pattern as React.FC<QrCodePattern.Props>

export interface QrCodePatternState extends QrCodeRootState {}

export interface QrCodePatternProps extends BaseUIComponentProps<'path', QrCodePatternState> {}

export namespace QrCodePattern {
  export type State = QrCodePatternState
  export type Props = QrCodePatternProps
}
