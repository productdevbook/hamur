import {
  SignaturePadClear,
  SignaturePadControl,
  SignaturePadGuide,
  SignaturePadRedo,
  SignaturePadRoot,
  SignaturePadStrokes,
  SignaturePadUndo,
} from '../../../../src/signature-pad'
import type { PartDef } from '../../renderer'

export {
  getSignatureBounds,
  getSignatureStrokePath,
  isSignatureEmpty,
  signatureToBlob,
  signatureToDataURL,
  signatureToSVG,
} from '../../../../src/signature-pad'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

export const SignaturePad = {
  Root: part(SignaturePadRoot, 'div', {
    onValueChange: ['valueChange', (event) => [event.value, event.details]],
  }),
  Control: part(SignaturePadControl, 'div'),
  Strokes: part(SignaturePadStrokes, 'svg'),
  Guide: part(SignaturePadGuide, 'div'),
  Clear: part(SignaturePadClear, 'button'),
  Undo: part(SignaturePadUndo, 'button'),
  Redo: part(SignaturePadRedo, 'button'),
}
