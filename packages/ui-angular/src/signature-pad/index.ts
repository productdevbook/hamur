import type { ChangeEventDetails } from '@hamur/ui-core'
import type {
  SignaturePadChangeReason,
  SignaturePadFormat,
  SignaturePadLabels,
  SignaturePadValue,
} from '@hamur/ui-core'
import type { SignaturePadActions } from '@hamur/ui-dom/signature-pad'
import {
  SignaturePadClear,
  SignaturePadControl,
  SignaturePadGuide,
  SignaturePadRedo,
  SignaturePadRoot,
  SignaturePadStrokes,
  SignaturePadUndo,
} from './parts'

export {
  SignaturePadClear,
  SignaturePadControl,
  SignaturePadGuide,
  SignaturePadRedo,
  SignaturePadRoot,
  SignaturePadStrokes,
  SignaturePadUndo,
}
export type {
  SignaturePadClearState,
  SignaturePadControlState,
  SignaturePadGuideState,
  SignaturePadRedoState,
  SignaturePadRootState,
  SignaturePadStrokesState,
  SignaturePadUndoState,
} from './parts'
export {
  getSignatureBounds,
  getSignatureStrokePath,
  isSignatureEmpty,
  signatureToSVG,
} from '@hamur/ui-core'
export type {
  SignatureBounds,
  SignatureExportOptions,
  SignaturePoint,
  SignatureStroke,
  SignatureStrokeWidths,
} from '@hamur/ui-core'
export { signatureToBlob, signatureToDataURL } from '@hamur/ui-dom'
export type { SignaturePadFormat, SignaturePadLabels, SignaturePadValue }

export type SignaturePadRootActions = SignaturePadActions
export type SignaturePadRootChangeEventReason = SignaturePadChangeReason
export type SignaturePadRootChangeEventDetails =
  ChangeEventDetails<SignaturePadRootChangeEventReason>

/** `valueChange`: once per stroke, Clear, Undo, Redo, shortcut, imperative action and reset. */
export interface SignaturePadValueChangeEvent {
  value: SignaturePadValue
  details: SignaturePadRootChangeEventDetails
}

export interface SignaturePadButtonState {
  /** Whether there is nothing to clear, undo or redo, or the pad is disabled or read-only. */
  disabled: boolean
}

/** Every part of the signature pad, for `imports: [SignaturePad]`. */
export const SignaturePad = [
  SignaturePadRoot,
  SignaturePadControl,
  SignaturePadStrokes,
  SignaturePadGuide,
  SignaturePadClear,
  SignaturePadUndo,
  SignaturePadRedo,
] as const
