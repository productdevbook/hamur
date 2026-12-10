import type { QrCodeErrorCorrection, QrCodeLabels, QrCodeState } from '@hamur/ui-core'
import { qrCodePrimitive, qrCodeTags } from '@hamur/ui-dom/qr-code'
import { labelledLife } from '../labelledLife'
import { createParts } from '../primitive'

export { encodeQrCode, qrCodeToSVG } from '@hamur/ui-core'
export type {
  QrCodeEncodeOptions,
  QrCodeErrorCorrection,
  QrCodeExportOptions,
  QrCodeLabels,
  QrCodeMatrix,
} from '@hamur/ui-core'
export { qrCodeToBlob, qrCodeToDataURL } from '@hamur/ui-dom'
export type { QrCodeDownloadType, QrCodeRasterOptions } from '@hamur/ui-dom'

export interface QrCodeRootState extends QrCodeState {}
export type QrCodeFrameState = QrCodeRootState
export type QrCodePatternState = QrCodeRootState
export type QrCodeOverlayState = QrCodeRootState
export interface QrCodeDownloadTriggerState extends QrCodeRootState {
  /** Whether the button is disabled: true while the value does not fit. */
  disabled: boolean
}

export type QrCodeRootLabels = QrCodeLabels
export type QrCodeRootErrorCorrection = QrCodeErrorCorrection

const OVERFLOW_ATTRIBUTES = {
  /** Present while the value does not fit a version 40 symbol. */
  overflow: 'data-overflow',
} as const

export const QrCodeRootDataAttributes = OVERFLOW_ATTRIBUTES
export const QrCodeFrameDataAttributes = OVERFLOW_ATTRIBUTES
export const QrCodePatternDataAttributes = OVERFLOW_ATTRIBUTES
export const QrCodeOverlayDataAttributes = OVERFLOW_ATTRIBUTES
export const QrCodeDownloadTriggerDataAttributes = {
  ...OVERFLOW_ATTRIBUTES,
  /** Present when the button is disabled, while the value does not fit. */
  disabled: 'data-disabled',
} as const

const parts = /* @__PURE__ */ createParts(qrCodePrimitive, qrCodeTags, undefined, {
  frame: labelledLife(),
  downloadTrigger: labelledLife({ slot: 'downloadTrigger' }),
})

/**
 * Groups all parts of the QR code and encodes the value.
 * Renders a `<div>` element.
 */
export const QrCodeRoot = parts.Root

/**
 * The symbol's `<svg>`, named "QR code: " and the value; hidden while the value does not fit.
 * Renders an `<svg>` element.
 */
export const QrCodeFrame = parts.Frame

/**
 * The dark modules, one path of runs filled with `currentColor`.
 * Renders a `<path>` element.
 */
export const QrCodePattern = parts.Pattern

/**
 * A logo over the symbol, hidden from assistive technology.
 * Renders a `<div>` element.
 */
export const QrCodeOverlay = parts.Overlay

/**
 * A button that downloads the symbol as a PNG or SVG file. Named "Download QR code" when its
 * content has no text; disabled while the value does not fit.
 * Renders a `<button>` element.
 */
export const QrCodeDownloadTrigger = parts.DownloadTrigger

export const QrCode = {
  Root: QrCodeRoot,
  Frame: QrCodeFrame,
  Pattern: QrCodePattern,
  Overlay: QrCodeOverlay,
  DownloadTrigger: QrCodeDownloadTrigger,
}
