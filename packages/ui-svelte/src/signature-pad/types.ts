import type {
  ChangeEventDetails,
  FieldRootState,
  SignatureExportOptions,
  SignaturePadChangeReason,
  SignaturePadFormat,
  SignaturePadLabels,
  SignaturePadValue,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export interface SignaturePadRootState extends FieldRootState {
  /** Whether there are no strokes. */
  empty: boolean
  /** Whether a stroke is in progress. */
  drawing: boolean
  /** Whether the user should be unable to change the strokes. */
  readOnly: boolean
  /** Whether a signature is required before submitting a form. */
  required: boolean
}

export interface SignaturePadRootActions {
  /** Clears the strokes, as one undoable step; returns whether they changed. */
  clear(): boolean
  /** Goes back one step; returns whether the strokes changed. */
  undo(): boolean
  /** Goes forward one undone step; returns whether the strokes changed. */
  redo(): boolean
  /** The strokes as an SVG document, with the pad's box, widths and ink colour unless given. */
  toSVG(options?: SignatureExportOptions): string
  /** The strokes as a `data:` URL, a PNG by default. */
  toDataURL(options?: SignatureExportOptions): string
  /** The strokes as a `Blob`, a PNG by default; `null` while empty. */
  toBlob(options?: SignatureExportOptions): Promise<Blob | null>
}

export type SignaturePadRootChangeEventReason = SignaturePadChangeReason
export type SignaturePadRootChangeEventDetails =
  ChangeEventDetails<SignaturePadRootChangeEventReason>
export type SignaturePadRootLabels = SignaturePadLabels

export interface SignaturePadRootProps extends PartProps<SignaturePadRootState> {
  /** The strokes. Use when controlled. */
  value?: SignaturePadValue | undefined
  /**
   * The strokes when the component is initially rendered. Use when uncontrolled.
   * Defaults to `[]`.
   */
  defaultValue?: SignaturePadValue | undefined
  /**
   * Event handler called once per stroke, Clear, Undo, Redo, shortcut, imperative action and
   * form reset. `eventDetails.cancel()` refuses the change.
   */
  onValueChange?:
    | ((value: SignaturePadValue, eventDetails: SignaturePadRootChangeEventDetails) => void)
    | undefined
  /**
   * The ink width in CSS pixels at pressure 0.
   * @default 1
   */
  minStrokeWidth?: number | undefined
  /**
   * The ink width in CSS pixels at pressure 1.
   * @default 3
   */
  maxStrokeWidth?: number | undefined
  /**
   * What the hidden input submits: an image as a `data:` URL, or the strokes as JSON.
   * @default 'png'
   */
  format?: SignaturePadFormat | undefined
  /**
   * Whether the component should ignore user interaction.
   * Merged with the `disabled` of `Field.Root`.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the strokes. The Control stays focusable and the
   * value is submitted.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether a signature is required before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /** Identifies the field when a form is submitted. */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden input.
   * Useful when the component is rendered outside the form.
   */
  form?: string | undefined
  /** A ref to clear, undo, redo and export from the app. */
  actionsRef?: { current: SignaturePadRootActions | null } | undefined
  /**
   * The texts, in English by default: the role description, the state texts, the buttons' names
   * and the announcements.
   */
  labels?: Partial<SignaturePadLabels> | undefined
}

export interface SignaturePadControlState extends SignaturePadRootState {}

export interface SignaturePadControlProps extends PartProps<SignaturePadControlState> {}

export interface SignaturePadStrokesState extends SignaturePadRootState {}

export interface SignaturePadStrokesProps extends PartProps<SignaturePadStrokesState> {}

export interface SignaturePadGuideState extends SignaturePadRootState {}

export interface SignaturePadGuideProps extends PartProps<SignaturePadGuideState> {}

export interface SignaturePadButtonState {
  /** Whether there is nothing to clear, undo or redo, or the pad is disabled or read-only. */
  disabled: boolean
}

export interface SignaturePadButtonProps extends PartProps<SignaturePadButtonState> {
  /**
   * Whether the button stays focusable while unavailable, so focus stays on it after a press.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface SignaturePadClearState extends SignaturePadButtonState {}

export interface SignaturePadClearProps extends SignaturePadButtonProps {}

export interface SignaturePadUndoState extends SignaturePadButtonState {}

export interface SignaturePadUndoProps extends SignaturePadButtonProps {}

export interface SignaturePadRedoState extends SignaturePadButtonState {}

export interface SignaturePadRedoProps extends SignaturePadButtonProps {}
