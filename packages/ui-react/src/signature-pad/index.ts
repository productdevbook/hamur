export * as SignaturePad from './index.parts'

export type * from './root/SignaturePadRoot'
export type * from './control/SignaturePadControl'
export type * from './strokes/SignaturePadStrokes'
export type * from './guide/SignaturePadGuide'
export type * from './clear/SignaturePadClear'
export type * from './undo/SignaturePadUndo'
export type * from './redo/SignaturePadRedo'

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
