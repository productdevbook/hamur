import {
  createComponent,
  createEffect,
  createRenderEffect,
  merge,
  onCleanup,
  untrack,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  FieldRootState,
  SignatureExportOptions,
  SignaturePadChangeDetails,
  SignaturePadChangeReason,
  SignaturePadFormat,
  SignaturePadLabels,
  SignaturePadValue,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  SignaturePadFieldLink,
  getSignaturePadValue,
  signaturePadPrimitive,
  signaturePadTags,
} from '@hamur/ui-dom/signature-pad'
import { fieldStateOf } from '@hamur/ui-dom/primitive/fieldControl'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import type { PartProps } from '../internals/Element'
import { useFieldContext, useFormContext, useLabelableContext } from '../internals/field'
import { useBaseUiId } from '../internals/ids'
import { createParts, usePart, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'

const selectRevision = (state: { revision: number }) => state.revision

/** The input the Field validates and the form submits: its ref is the Field's `validation.inputRef`. */
function HiddenInput(props: { instance: AnyInstance }) {
  const { validation } = useFieldContext()
  onCleanup(() => {
    validation.inputRef.current = null
  })
  return usePart(props.instance, 'hiddenInput', { ref: validation.inputRef }, 'input')
}

/** The Root's Field side, its hidden input as its last child and the status region after it. */
const signaturePadField: RootCapability = (instance, options, props) => {
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const value = useSelect(instance, getSignaturePadValue)
  const revision = useSelect(instance, selectRevision)
  const link = new SignaturePadFieldLink(instance)
  const id = useBaseUiId()
  const input = {
    get id() {
      return id()
    },
    field,
    form,
    labelable,
    scope: undefined,
  } as unknown as GroupFieldInput
  const describedBy = () => labelable.getDescriptionProps({})['aria-describedby']
  const write = () => untrack(() => link.write(input))
  write()
  createRenderEffect(
    () => [fieldStateOf(field, input.id, undefined), labelable.labelId, describedBy()] as const,
    write,
    { defer: true },
  )
  // The controller syncs after every change of what it reads: the strokes, the history, the
  // options that decide what it accepts and the form value, and the Field.
  createEffect(
    () =>
      [
        value(),
        revision(),
        options.disabled,
        options.readOnly,
        options.format,
        options.minStrokeWidth,
        options.maxStrokeWidth,
        field.name,
        field.disabled,
        labelable.labelId,
        describedBy(),
      ] as const,
    () => untrack(() => link.sync(input)),
  )
  let hidden: JSX.Element | undefined
  return {
    props: merge(props, {
      get children() {
        const children = props.children
        return (state: unknown) => [
          untrack(() =>
            typeof children === 'function' && children.length
              ? (children as (state: unknown) => JSX.Element)(state)
              : children,
          ),
          (hidden ??= createComponent(HiddenInput, { instance })),
        ]
      },
    }),
    after: () => createComponent(signaturePadParts.Status, {}),
  }
}

export const signaturePadParts = createParts(
  signaturePadPrimitive,
  signaturePadTags,
  signaturePadField,
)

/**
 * Groups all parts of the signature pad: a surface drawn on with a mouse, a finger or a pen, and
 * the buttons that clear, undo and redo the strokes. Renders a `<div>` element with the hidden
 * input, followed by the status region.
 *
 * Documentation: [Base UI Signature Pad](https://base-ui.com/react/components/signature-pad)
 */
export function SignaturePadRoot(props: SignaturePadRootProps): JSX.Element {
  return createComponent(signaturePadParts.Root, props as never)
}

export interface SignaturePadRootState extends FieldRootState {
  /**
   * Whether there are no strokes.
   */
  empty: boolean
  /**
   * Whether a stroke is in progress.
   */
  drawing: boolean
  /**
   * Whether the user should be unable to change the strokes.
   */
  readOnly: boolean
  /**
   * Whether a signature is required before submitting a form.
   */
  required: boolean
}

export interface SignaturePadRootActions {
  /**
   * Clears the strokes, as one undoable step; returns whether they changed.
   */
  clear(): boolean
  /**
   * Goes back one step; returns whether the strokes changed.
   */
  undo(): boolean
  /**
   * Goes forward one undone step; returns whether the strokes changed.
   */
  redo(): boolean
  /**
   * The strokes as an SVG document, with the pad's box, widths and ink colour unless given.
   */
  toSVG(options?: SignatureExportOptions): string
  /**
   * The strokes as a `data:` URL, a PNG by default.
   */
  toDataURL(options?: SignatureExportOptions): string
  /**
   * The strokes as a `Blob`, a PNG by default; `null` while empty.
   */
  toBlob(options?: SignatureExportOptions): Promise<Blob | null>
}

export type SignaturePadRootChangeEventReason = SignaturePadChangeReason
export type SignaturePadRootChangeEventDetails = SignaturePadChangeDetails

export interface SignaturePadRootProps
  extends
    PartProps<SignaturePadRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'defaultValue' | 'value'
    > {
  /**
   * The strokes. Use when controlled.
   */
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
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden input.
   * Useful when the component is rendered outside the form.
   */
  form?: string | undefined
  /**
   * A ref to clear, undo, redo and export from the app.
   */
  actionsRef?: { current: SignaturePadRootActions | null } | undefined
  /**
   * The texts, in English by default: the role description, the state texts, the buttons' names
   * and the announcements.
   */
  labels?: Partial<SignaturePadLabels> | undefined
}

export namespace SignaturePadRoot {
  export type State = SignaturePadRootState
  export type Props = SignaturePadRootProps
  export type Actions = SignaturePadRootActions
  export type ChangeEventReason = SignaturePadRootChangeEventReason
  export type ChangeEventDetails = SignaturePadRootChangeEventDetails
  export type Labels = SignaturePadLabels
}
