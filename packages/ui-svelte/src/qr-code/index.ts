export * as QrCode from './parts/index.parts'
export type {
  QrCodeRootProps,
  QrCodeRootState,
  QrCodeRootLabels,
  QrCodeRootErrorCorrection,
  QrCodeFrameProps,
  QrCodeFrameState,
  QrCodePatternProps,
  QrCodePatternState,
  QrCodeOverlayProps,
  QrCodeOverlayState,
  QrCodeDownloadTriggerProps,
  QrCodeDownloadTriggerState,
} from './types'

export * as QrCodeRootDataAttributes from './QrCodeRootDataAttributes'
export * as QrCodeFrameDataAttributes from './QrCodeRootDataAttributes'
export * as QrCodePatternDataAttributes from './QrCodeRootDataAttributes'
export * as QrCodeOverlayDataAttributes from './QrCodeRootDataAttributes'
export * as QrCodeDownloadTriggerDataAttributes from './QrCodeDownloadTriggerDataAttributes'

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
