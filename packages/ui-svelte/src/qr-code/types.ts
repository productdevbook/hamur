import type { QrCodeErrorCorrection, QrCodeLabels, QrCodeState } from '@hamur/ui-core'
import type { QrCodeDownloadType } from '@hamur/ui-dom'
import type { PartProps } from '../internals/primitive.svelte'

export interface QrCodeRootState extends QrCodeState {}

export type QrCodeRootLabels = QrCodeLabels
export type QrCodeRootErrorCorrection = QrCodeErrorCorrection

export interface QrCodeRootProps extends PartProps<QrCodeRootState> {
  /** The text encoded in the symbol. */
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
  /** The texts, in English by default: the Frame's name and the DownloadTrigger's. */
  labels?: Partial<QrCodeLabels> | undefined
}

export interface QrCodeFrameState extends QrCodeRootState {}

export interface QrCodeFrameProps extends PartProps<QrCodeFrameState> {}

export interface QrCodePatternState extends QrCodeRootState {}

export interface QrCodePatternProps extends PartProps<QrCodePatternState> {}

export interface QrCodeOverlayState extends QrCodeRootState {}

export interface QrCodeOverlayProps extends PartProps<QrCodeOverlayState> {}

export interface QrCodeDownloadTriggerState extends QrCodeRootState {
  /** Whether the button is disabled: while the value does not fit. */
  disabled: boolean
}

export interface QrCodeDownloadTriggerProps extends Omit<
  PartProps<QrCodeDownloadTriggerState>,
  'ref'
> {
  ref?: HTMLButtonElement | null | undefined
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
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}
