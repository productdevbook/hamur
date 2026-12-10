import { qrCodePrimitive, qrCodeTags } from '@hamur/ui-dom/qr-code'
import { defineParts } from '../internals/primitive'
import { namedByText } from '../internals/own-parts'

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

const parts = defineParts(qrCodePrimitive, qrCodeTags, {
  parts: { frame: { inner: 'pattern' }, downloadTrigger: namedByText },
})

/**
 * A QR code of `value`: `<hamur-qr-code>` and its parts. The Frame wraps your `<svg>`, and the
 * Pattern is the `<path>` inside it, which the Frame adds when the `<svg>` has none.
 */
export const QrCode = {
  Root: parts.Root,
  Frame: parts.Frame,
  /** The Pattern has no element of its own: it is the `<path>` of the Frame's `<svg>`. */
  Pattern: 'path' as const,
  Overlay: parts.Overlay,
  DownloadTrigger: parts.DownloadTrigger,
}
