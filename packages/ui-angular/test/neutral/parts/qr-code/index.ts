import {
  QrCodeDownloadTrigger,
  QrCodeFrame,
  QrCodeOverlay,
  QrCodePattern,
  QrCodeRoot,
} from '../../../../src/qr-code'
import type { PartDef } from '../../renderer'

export { encodeQrCode, qrCodeToBlob, qrCodeToDataURL, qrCodeToSVG } from '../../../../src/qr-code'

const part = (directive: PartDef['directive'], tag: string) =>
  ({ kind: 'part', directive, tag, outputs: {} }) satisfies PartDef

export const QrCode = {
  Root: part(QrCodeRoot, 'div'),
  Frame: part(QrCodeFrame, 'svg'),
  Pattern: part(QrCodePattern, 'path'),
  Overlay: part(QrCodeOverlay, 'div'),
  DownloadTrigger: part(QrCodeDownloadTrigger, 'button'),
}
