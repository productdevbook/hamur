export * as QrCode from './index.parts'

export type * from './root/QrCodeRoot'
export type * from './frame/QrCodeFrame'
export type * from './pattern/QrCodePattern'
export type * from './overlay/QrCodeOverlay'
export type * from './download-trigger/QrCodeDownloadTrigger'

export * as QrCodeRootDataAttributes from './root/QrCodeRootDataAttributes'
export * as QrCodeFrameDataAttributes from './root/QrCodeRootDataAttributes'
export * as QrCodePatternDataAttributes from './root/QrCodeRootDataAttributes'
export * as QrCodeOverlayDataAttributes from './root/QrCodeRootDataAttributes'
export * as QrCodeDownloadTriggerDataAttributes from './download-trigger/QrCodeDownloadTriggerDataAttributes'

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
