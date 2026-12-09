import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { QrCodeErrorCorrection, QrCodeLabels, QrCodeState } from '@hamur/ui-core'
import { qrCodePrimitive, qrCodeTags } from '@hamur/ui-dom/qr-code'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'

export const qrCodeParts = createParts(qrCodePrimitive, qrCodeTags)

/**
 * Groups all parts of the QR code and encodes the value into its symbol.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI QR Code](https://base-ui.com/react/components/qr-code)
 */
export function QrCodeRoot(props: QrCodeRootProps): JSX.Element {
  return createComponent(qrCodeParts.Root, props as never)
}

export interface QrCodeRootState extends QrCodeState {}

export interface QrCodeRootProps
  extends
    PartProps<QrCodeRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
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
