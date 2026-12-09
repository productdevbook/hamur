import { h } from 'vue'
import type { VNode } from 'vue'
import type {
  ChangeEventDetails,
  FieldRootState,
  SignatureExportOptions,
  SignaturePadChangeReason,
  SignaturePadLabels,
} from '@hamur/ui-core'
import {
  SignaturePadFieldLink,
  getSignaturePadControlText,
  getSignaturePadPaths,
  getSignaturePadValue,
  signaturePadPrimitive,
  signaturePadTags,
} from '@hamur/ui-dom/signature-pad'
import type { SignaturePadOptions } from '@hamur/ui-dom/signature-pad'
import { useFieldContext } from '../internals'
import { createParts, modelChange, useOption, usePart, withoutModels } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { groupControl, useHiddenInput } from '../primitive-form'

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
export interface SignaturePadControlState extends SignaturePadRootState {}
export interface SignaturePadStrokesState extends SignaturePadRootState {}
export interface SignaturePadGuideState extends SignaturePadRootState {}
export interface SignaturePadButtonState {
  /** Whether there is nothing to clear, undo or redo, or the pad is disabled or read-only. */
  disabled: boolean
}
export interface SignaturePadClearState extends SignaturePadButtonState {}
export interface SignaturePadUndoState extends SignaturePadButtonState {}
export interface SignaturePadRedoState extends SignaturePadButtonState {}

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

const group = groupControl(SignaturePadFieldLink, { scoped: false })

/**
 * The Root is its Field's control (`SignaturePadFieldLink`) with the hidden input as its last
 * child and the status region after it. A part outside a Root reads one instance whose `outside`
 * option is set: it does nothing and warns once bound. `value` is not a controlled key, so
 * `v-model:value` follows its changes through `modelChange`.
 */
const signaturePadRoot: RootCapability = {
  props: {},
  late: true,
  detached: { outside: true },
  before(props, attrs) {
    const onValueChange = modelChange(props, attrs, 'value')
    return () => ({ onValueChange })
  },
  setup(instance, props, attrs, expose, sync) {
    const control = group.setup(instance, props, attrs, expose, sync)
    const field = useFieldContext()
    const strokes = useOption(instance, getSignaturePadValue)
    const hidden = useHiddenInput(instance, field.validation, () => undefined, 'hiddenInput')
    const status = usePart(instance, 'status', 'div')
    let root: Element | undefined
    // The Root renders a Fragment with the status region, so `$el` is the group.
    expose({
      get $el() {
        return root ?? null
      },
    })
    return {
      attrs(rest) {
        void strokes.value
        return control.attrs(withoutModels(rest, ['value']))
      },
      element: (element) => void (root = element),
      end: () => [hidden({}, {})] as VNode[],
      after: () => [status({}, {})],
    }
  },
}

/** The Control holds a visually hidden state text as its last child (none outside a Root). */
const controlLife: PartLife = (instance) => {
  const text = useOption(instance, getSignaturePadControlText)
  return {
    children: (slot) => (slotProps) => [
      ...(slot?.(slotProps) ?? []),
      ...((instance.options as SignaturePadOptions).outside
        ? []
        : [h(parts.StateText, null, () => text.value)]),
    ],
  }
}

const selectRevision = (state: { revision: number }) => state.revision
const selectWidths = (_: unknown, options: SignaturePadOptions) =>
  `${options.minStrokeWidth}:${options.maxStrokeWidth}`

/** The Strokes render one `path` per stroke, the stroke in progress last with `data-drawing`. */
const strokesLife: PartLife = (instance) => {
  const revision = useOption(instance, selectRevision)
  const strokes = useOption(instance, getSignaturePadValue)
  const widths = useOption(instance, selectWidths)
  return {
    children: () => () => {
      void revision.value
      void strokes.value
      void widths.value
      const { paths, drawing } = getSignaturePadPaths(instance)
      return [
        ...paths.map((d, index) => h('path', { key: index, fill: 'currentColor', d })),
        ...(drawing != null
          ? [h('path', { key: 'drawing', fill: 'currentColor', d: drawing, 'data-drawing': '' })]
          : []),
      ]
    },
  }
}

/** The buttons call their default slot with their state, as before: its fields and `state`. */
const buttonLife: PartLife = () => ({
  children: (slot) => slot && (({ state }) => slot({ ...state, state })),
})

const parts = createParts(
  signaturePadPrimitive,
  signaturePadTags,
  signaturePadRoot,
  {
    control: controlLife,
    strokes: strokesLife,
    clear: buttonLife,
    undo: buttonLife,
    redo: buttonLife,
  },
  true,
)

/**
 * Groups all parts of the signature pad: a surface drawn on with a mouse, a finger or a pen, and
 * the buttons that clear, undo and redo the strokes. Renders a `<div>` element with the hidden
 * input, followed by the status region.
 */
export const SignaturePadRoot = parts.Root

/**
 * The surface drawn on: an `application` named by the Field label and described by its state
 * ("Empty" or "Signed"), the Field description and the error. Holds the Strokes and the Guide.
 * Renders a `<div>` element.
 */
export const SignaturePadControl = parts.Control

/**
 * The ink: one `path` per stroke, filled with `currentColor`, the stroke in progress last with
 * `data-drawing`. Place it inside the Control.
 * Renders an `<svg>` element.
 */
export const SignaturePadStrokes = parts.Strokes

/**
 * A presentational hint inside the Control, such as a baseline or an "×", hidden from assistive
 * technology. Instructions a reader needs belong in `Field.Description`.
 * Renders a `<div>` element.
 */
export const SignaturePadGuide = parts.Guide

/**
 * Clears the strokes, as one step Undo can take back.
 * Named "Clear" and the Field label; `aria-disabled` while there is nothing to do.
 * Renders a `<button>` element.
 */
export const SignaturePadClear = parts.Clear

/**
 * Takes back the last stroke, Clear or Redo.
 * Named "Undo" and the Field label; `aria-disabled` while there is nothing to do.
 * Renders a `<button>` element.
 */
export const SignaturePadUndo = parts.Undo

/**
 * Puts back the step Undo took back.
 * Named "Redo" and the Field label; `aria-disabled` while there is nothing to do.
 * Renders a `<button>` element.
 */
export const SignaturePadRedo = parts.Redo

export const SignaturePad = {
  Root: SignaturePadRoot,
  Control: SignaturePadControl,
  Strokes: SignaturePadStrokes,
  Guide: SignaturePadGuide,
  Clear: SignaturePadClear,
  Undo: SignaturePadUndo,
  Redo: SignaturePadRedo,
}
