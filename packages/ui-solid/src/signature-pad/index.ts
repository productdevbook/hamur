export * as SignaturePad from './index.parts'

export type * from './SignaturePadRoot'
export type * from './SignaturePadControl'
export type * from './SignaturePadStrokes'
export type * from './SignaturePadGuide'
export type * from './SignaturePadClear'
export type * from './SignaturePadUndo'
export type * from './SignaturePadRedo'

export {
  getSignatureBounds,
  getSignatureStrokePath,
  isSignatureEmpty,
  signatureToSVG,
} from '@hamur/ui-core'
export type {
  SignatureBounds,
  SignatureExportOptions,
  SignaturePadValue,
  SignaturePoint,
  SignatureStroke,
  SignatureStrokeWidths,
} from '@hamur/ui-core'
export { signatureToBlob, signatureToDataURL } from '@hamur/ui-dom'
