import {
  For,
  createComponent,
  createEffect,
  createRenderEffect,
  flush,
  merge,
  onCleanup,
  untrack,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  ActionDetails,
  ChangeEventDetails as CoreChangeEventDetails,
  FieldRootState,
  GridListMoveDetails,
  TagsInputActionState,
  TagsInputChangeReason,
  TagsInputInputValueChangeReason,
  TagsInputLabels,
  TagsInputRejection,
  TagsInputValidate,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { TagsInputFieldLink, tagsInputPrimitive, tagsInputTags } from '@hamur/ui-dom/tags-input'
import { fieldStateOf } from '@hamur/ui-dom/primitive/fieldControl'
import { useDirection } from '../direction-provider'
import type { PartProps } from '../internals/Element'
import { useFieldContext, useFormContext, useLabelableContext } from '../internals/field'
import { useBaseUiId } from '../internals/ids'
import { createParts, usePart, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'

const selectValue = (state: { value: readonly string[] }) => state.value

/** The input the Field validates: its ref is the Field's `validation.inputRef`. */
function HiddenInput(props: { instance: AnyInstance }) {
  const { validation } = useFieldContext()
  onCleanup(() => {
    validation.inputRef.current = null
  })
  return usePart(
    props.instance,
    'hiddenInput',
    {
      ref: (element: HTMLInputElement) => {
        validation.inputRef.current = element
      },
    },
    'input',
  )
}

/** One hidden input per tag, which submits it under the name. */
function NameInputs(props: { instance: AnyInstance }) {
  const value = useSelect(props.instance, selectValue)
  return (
    <For each={value()} keyed={false}>
      {(_, index) => usePart(props.instance, 'nameInput', { key: index, partKey: index }, 'input')}
    </For>
  )
}

/**
 * The Root is its Field's control (`TagsInputFieldLink`): written in render, synced after it. Its
 * hidden inputs are the Root's last children and the status region is its next sibling.
 */
const tagsInputField: RootCapability = (instance, options, props) => {
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const value = useSelect(instance, selectValue)
  const link = new TagsInputFieldLink(instance)
  const ownId = useBaseUiId()
  const input = {
    get id() {
      return labelable.controlId ?? ownId()
    },
    field,
    form,
    labelable,
    scope: undefined,
  } as unknown as Parameters<TagsInputFieldLink['write']>[0]
  const describedBy = () => labelable.getDescriptionProps({})['aria-describedby']
  const write = () => untrack(() => link.write(input))
  write()
  createRenderEffect(
    () => [fieldStateOf(field, input.id, undefined), labelable.labelId, describedBy()] as const,
    write,
    { defer: true },
  )
  createEffect(
    () =>
      [
        input.id,
        value(),
        options.disabled,
        options.name,
        field.name,
        field.disabled,
        labelable.labelId,
        describedBy(),
      ] as const,
    () => untrack(() => link.sync(input)),
  )
  let hidden: JSX.Element | undefined
  const hiddenParts = () => [
    createComponent(HiddenInput, { instance }),
    createComponent(NameInputs, { instance }),
  ]
  return {
    props: merge(props, {
      get children() {
        const children = props.children
        // The author's function child keeps its own computation, so the hidden inputs outlive it.
        return (state: unknown) => [
          typeof children === 'function' && children.length
            ? () => (children as (state: unknown) => JSX.Element)(state)
            : children,
          (hidden ??= hiddenParts()),
        ]
      },
    }),
    after: () => createComponent(tagsInputParts.Status, {}),
  }
}

/** The controller's edit start needs its TagEditInput in the document at once, to focus it. */
function flushed(fn: () => void) {
  fn()
  flush()
}

export const tagsInputParts = createParts(tagsInputPrimitive, tagsInputTags, tagsInputField, () => {
  const direction = useDirection()
  return () => ({ direction: direction(), flush: flushed })
})

/**
 * Groups all parts of the tags input: a text field whose value is the list of tags typed into
 * it. Renders a `<div>` element with the hidden inputs, followed by the status region.
 *
 * Documentation: [Base UI Tags Input](https://base-ui.com/react/components/tags-input)
 */
export function TagsInputRoot(props: TagsInputRootProps): JSX.Element {
  return createComponent(tagsInputParts.Root, props as never)
}

export interface TagsInputRootState extends FieldRootState, TagsInputActionState {
  /**
   * Whether the user should be unable to change the tags.
   */
  readOnly: boolean
  /**
   * Whether the user must add a tag before submitting a form.
   */
  required: boolean
  /**
   * Whether the value has no tags.
   */
  empty: boolean
  /**
   * Whether the value holds `max` tags.
   */
  full: boolean
}

export interface TagsInputRootActions {
  /**
   * Runs `text` through the rules as a list (a picked suggestion); returns whether a tag was
   * added.
   */
  add(text: string): boolean
}

export type TagsInputRootChangeEventReason = TagsInputChangeReason
export type TagsInputRootChangeEventDetails =
  CoreChangeEventDetails<TagsInputRootChangeEventReason> & {
    /** The tags that joined the value. */
    added: string[]
    /** The tags that left the value. */
    removed: string[]
  }
export type TagsInputRootInputValueChangeEventReason = TagsInputInputValueChangeReason
export type TagsInputRootInputValueChangeEventDetails =
  CoreChangeEventDetails<TagsInputRootInputValueChangeEventReason>
export type TagsInputRootRejectEventReason = TagsInputChangeReason
export type TagsInputRootRejectEventDetails = CoreChangeEventDetails<TagsInputRootRejectEventReason>

export interface TagsInputRootProps
  extends
    PartProps<TagsInputRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'defaultValue' | 'value'
    > {
  /**
   * The tags. Use when controlled.
   */
  value?: readonly string[] | undefined
  /**
   * The tags when the component is initially rendered. Use when uncontrolled.
   */
  defaultValue?: readonly string[] | undefined
  /**
   * Event handler called when the tags change, once per gesture. `eventDetails.added` and
   * `eventDetails.removed` hold the tags that joined and left the value.
   */
  onValueChange?:
    | ((value: string[], eventDetails: TagsInputRootChangeEventDetails) => void)
    | undefined
  /**
   * An async function run after `onValueChange` with the new tags and their details, which carry a
   * `signal`. While its promise is pending, the value is the new tags and the parts have
   * `data-pending`; when it rejects, the value is the last confirmed tags again.
   */
  valueChangeAction?:
    | ((value: string[], eventDetails: ActionDetails<TagsInputRootChangeEventDetails>) => unknown)
    | undefined
  /**
   * Called with the reason when `valueChangeAction` fails: put back the tags you render here.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?:
    | ((error: unknown, eventDetails: TagsInputRootChangeEventDetails) => void)
    | undefined
  /**
   * The text of the Input. Use when controlled.
   */
  inputValue?: string | undefined
  /**
   * The text of the Input when the component is initially rendered.
   */
  defaultInputValue?: string | undefined
  /**
   * Event handler called when the text of the Input changes.
   */
  onInputValueChange?:
    | ((inputValue: string, eventDetails: TagsInputRootInputValueChangeEventDetails) => void)
    | undefined
  /**
   * The strings that end a tag in typed, pasted or dropped text. A line break always splits a
   * paste or a drop; `[]` leaves only Enter. Defaults to `[',']`.
   */
  delimiters?: readonly string[] | undefined
  /**
   * Whether the text left in the Input is added when focus leaves the component.
   * @default true
   */
  addOnBlur?: boolean | undefined
  /**
   * Whether a tag equal to one already there is accepted.
   * @default false
   */
  allowDuplicates?: boolean | undefined
  /**
   * Checks an entry after it is trimmed. Returns `true` to accept it, `false` to refuse it as
   * invalid, or a message to refuse it with that message.
   */
  validateTag?: TagsInputValidate | undefined
  /**
   * The most tags the value holds. Entries past it are refused.
   * @default Infinity
   */
  max?: number | undefined
  /**
   * Event handler called with the entries of a gesture that were not added, each with its errors.
   */
  onTagReject?:
    | ((rejections: TagsInputRejection[], eventDetails: TagsInputRootRejectEventDetails) => void)
    | undefined
  /**
   * Whether a tag can be edited in place, with Enter or a double-click.
   * @default false
   */
  editable?: boolean | undefined
  /**
   * Whether tags can be moved by dragging, and with Ctrl/Cmd+X then Ctrl/Cmd+V.
   * @default false
   */
  allowMove?: boolean | undefined
  /**
   * Whether a move may happen.
   */
  canMove?: ((details: GridListMoveDetails<string>) => boolean) | undefined
  /**
   * Whether the arrow keys wrap from the last tag to the first and back.
   * @default false
   */
  loopFocus?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the tags. The tags stay focusable and are
   * submitted.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must add a tag before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Identifies the field when a form is submitted: one value per tag.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden inputs.
   * Useful when the component is rendered outside the form.
   */
  form?: string | undefined
  /**
   * A ref to add text from the app (a picked suggestion).
   */
  actionsRef?: { current: TagsInputRootActions | null } | undefined
  /**
   * The texts, in English by default. `{name}`, `{count}`, `{max}` and `{previous}` are replaced;
   * an empty text is not announced.
   */
  labels?: Partial<TagsInputLabels> | undefined
}

export namespace TagsInputRoot {
  export type State = TagsInputRootState
  export type Props = TagsInputRootProps
  export type Actions = TagsInputRootActions
  export type ChangeEventReason = TagsInputRootChangeEventReason
  export type ChangeEventDetails = TagsInputRootChangeEventDetails
  export type InputValueChangeEventReason = TagsInputRootInputValueChangeEventReason
  export type InputValueChangeEventDetails = TagsInputRootInputValueChangeEventDetails
  export type RejectEventReason = TagsInputRootRejectEventReason
  export type RejectEventDetails = TagsInputRootRejectEventDetails
  export type Labels = TagsInputLabels
  export type Rejection = TagsInputRejection
  export type Validate = TagsInputValidate
}
