'use client'
import * as React from 'react'
import * as ReactDOM from 'react-dom'
import type {
  GridListMoveDetails,
  TagsInputChangeReason,
  TagsInputInputValueChangeReason,
  TagsInputLabels,
  TagsInputRejection,
  TagsInputValidate,
} from '@hamur/ui-core'
import { setActionScope } from '@hamur/ui-core/action'
import type { ActionDetails } from '@hamur/ui-core/action'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { TagsInputFieldLink, tagsInputPrimitive, tagsInputTags } from '@hamur/ui-dom/tags-input'
import type { BaseUIComponentProps } from '../../internals/types'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import {
  createParts,
  holdWrites,
  memo,
  rootId,
  usePart,
  useSelect,
} from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import { useDirection } from '../../internals/direction-context/DirectionContext'
import { useFieldRootContext } from '../../internals/field-root-context/FieldRootContext'
import { useFormContext } from '../../internals/form-context/FormContext'
import { useLabelableContext } from '../../internals/labelable-provider/LabelableContext'
import { NOOP } from '../../internals/noop'
import type { FieldRootState } from '../../field/root/FieldRoot'

// An action prop runs in a Transition, as React's `*Action` props do (decision 210, row 18).
setActionScope(React.startTransition)

const linkOf = memo((instance: AnyInstance) => new TagsInputFieldLink(instance))
const selectValue = (state: { value: readonly string[] }) => state.value

/** The input the Field validates: its ref is the Field's `validation.inputRef`. */
function HiddenInput(props: { instance: AnyInstance }) {
  const { validation } = useFieldRootContext()
  return usePart(
    props.instance,
    'hiddenInput',
    { ref: validation.inputRef, onChange: NOOP, suppressHydrationWarning: true },
    'input',
  )
}

/** One hidden input per tag, which submits it under the name. */
function NameInputs(props: { instance: AnyInstance }) {
  const value = useSelect(props.instance, selectValue)
  return value.map((_, index) => (
    // eslint-disable-next-line react/no-array-index-key
    <NameInput key={index} instance={props.instance} index={index} />
  ))
}

function NameInput(props: { instance: AnyInstance; index: number }) {
  return usePart(props.instance, 'nameInput', { partKey: props.index }, 'input')
}

/** The Root's Field side, its hidden inputs as its last children and the status region after it. */
const tagsInputField: RootCapability = (instance, _options, props) => {
  const field = useFieldRootContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const value = useSelect(instance, selectValue)
  const link = linkOf(instance)
  const input = {
    id: labelable.controlId ?? `base-ui-${rootId(instance)}`,
    field,
    form,
    labelable,
    scope: undefined,
  } as unknown as Parameters<TagsInputFieldLink['write']>[0]
  holdWrites(instance, () => link.write(input))
  return {
    props: {
      ...props,
      children: (
        <React.Fragment>
          {props.children as React.ReactNode}
          <HiddenInput instance={instance} />
          <NameInputs instance={instance} />
        </React.Fragment>
      ),
    },
    after: <tagsInputParts.Status />,
    commit: () => link.sync(input),
    // The props are new on each render: the controller syncs after every commit of the Root.
    deps: [props, value, field, form, labelable],
  }
}

export const tagsInputParts = createParts(tagsInputPrimitive, tagsInputTags, tagsInputField)
const Root = tagsInputParts.Root as unknown as React.FC<Record<string, unknown>>

/**
 * Groups all parts of the tags input: a text field whose value is the list of tags typed into
 * it. Renders a `<div>` element with the hidden inputs, followed by the status region.
 *
 * Documentation: [Base UI Tags Input](https://base-ui.com/react/components/tags-input)
 */
export const TagsInputRoot = function TagsInputRoot(props: TagsInputRoot.Props) {
  return <Root {...(props as object)} flush={ReactDOM.flushSync} direction={useDirection()} />
} as unknown as React.ForwardRefExoticComponent<
  Omit<TagsInputRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface TagsInputRootState extends FieldRootState {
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
  /**
   * Whether a `valueChangeAction` run is pending or waiting.
   */
  pending: boolean
  /**
   * The reason the last `valueChangeAction` run failed, until the next change starts.
   */
  actionError: unknown
}

export interface TagsInputRootActions {
  /**
   * Runs `text` through the rules as a list (a picked suggestion); returns whether a tag was
   * added.
   */
  add(text: string): boolean
}

export type TagsInputRootChangeEventReason = TagsInputChangeReason
export type TagsInputRootChangeEventDetails = BaseUIChangeEventDetails<
  TagsInputRoot.ChangeEventReason,
  { added: string[]; removed: string[] }
>
export type TagsInputRootInputValueChangeEventReason = TagsInputInputValueChangeReason
export type TagsInputRootInputValueChangeEventDetails =
  BaseUIChangeEventDetails<TagsInputRoot.InputValueChangeEventReason>
export type TagsInputRootRejectEventReason = TagsInputChangeReason
export type TagsInputRootRejectEventDetails =
  BaseUIChangeEventDetails<TagsInputRoot.RejectEventReason>

export interface TagsInputRootProps extends Omit<
  BaseUIComponentProps<'div', TagsInputRootState>,
  'defaultValue' | 'onChange'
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
    | ((value: string[], eventDetails: TagsInputRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * An async function run after `onValueChange` with the new tags and their details, which carry a
   * `signal`. While its promise is pending, the value is the new tags and the parts have
   * `data-pending`; when it rejects, the value is the last confirmed tags again.
   * It runs inside `startTransition`.
   */
  valueChangeAction?:
    | ((
        value: string[],
        eventDetails: ActionDetails<TagsInputRoot.ChangeEventDetails>,
      ) => unknown | Promise<unknown>)
    | undefined
  /**
   * Called with the reason when `valueChangeAction` fails: put back the tags you render here.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?:
    | ((error: unknown, eventDetails: TagsInputRoot.ChangeEventDetails) => void)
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
    | ((inputValue: string, eventDetails: TagsInputRoot.InputValueChangeEventDetails) => void)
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
    | ((rejections: TagsInputRejection[], eventDetails: TagsInputRoot.RejectEventDetails) => void)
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
  actionsRef?: React.RefObject<TagsInputRootActions | null> | undefined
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
