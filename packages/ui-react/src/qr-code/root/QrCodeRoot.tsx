'use client'
import type * as React from 'react'
import { qrCodePrimitive, qrCodeTags } from '@hamur/ui-dom/qr-code'
import type { QrCodeErrorCorrection, QrCodeLabels, QrCodeState } from '@hamur/ui-core'
import { createParts } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'

export const qrCodeParts = createParts(qrCodePrimitive, qrCodeTags)

/**
 * Groups all parts of the QR code and encodes the value into its symbol.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI QR Code](https://base-ui.com/react/components/qr-code)
 */
export const QrCodeRoot = qrCodeParts.Root as React.FC<QrCodeRoot.Props>

export interface QrCodeRootState extends QrCodeState {}

export interface QrCodeRootProps extends BaseUIComponentProps<'div', QrCodeRootState> {
  /**
   * The text encoded in the symbol.
   */
  value: string
  /**
   * The error correction level requested: `L`, `M`, `Q` or `H`.
   * @default 'M'
   */
  errorCorrection?: QrCodeErrorCorrection | undefined
  /**
   * Whether the level is raised to the highest one that fits the same version.
   * @default true
   */
  boostErrorCorrection?: boolean | undefined
  /**
   * The modules of light margin on each side, drawn inside the Frame.
   * @default 4
   */
  quietZone?: number | undefined
  /**
   * The smallest version used, 1 to 40.
   * @default 1
   */
  minVersion?: number | undefined
  /**
   * The texts, in English by default: the Frame's name and the DownloadTrigger's.
   */
  labels?: Partial<QrCodeLabels> | undefined
}

export namespace QrCodeRoot {
  export type State = QrCodeRootState
  export type Props = QrCodeRootProps
  export type Labels = QrCodeLabels
  export type ErrorCorrection = QrCodeErrorCorrection
}
