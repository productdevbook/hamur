import type {
  ActionDetails,
  ChangeEventDetails,
  FieldRootState,
  TagsInputActionState,
  GridListMoveDetails,
  TagsInputChangeReason,
  TagsInputError,
  TagsInputInputValueChangeReason,
  TagsInputLabels,
  TagsInputRejection,
  TagsInputValidate,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'
import type { TransitionStatus } from '../internals/internals.svelte'
import type { TagListTagState } from '../internals/tag-list/types'

export interface TagsInputRootState extends FieldRootState, TagsInputActionState {
  /** Whether the user should be unable to change the tags. */
  readOnly: boolean
  /** Whether the user must add a tag before submitting a form. */
  required: boolean
  /** Whether the value has no tags. */
  empty: boolean
  /** Whether the value holds `max` tags. */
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
export type TagsInputRootChangeEventDetails = ChangeEventDetails<TagsInputRootChangeEventReason> & {
  added: string[]
  removed: string[]
}
export type TagsInputRootInputValueChangeEventReason = TagsInputInputValueChangeReason
export type TagsInputRootInputValueChangeEventDetails =
  ChangeEventDetails<TagsInputRootInputValueChangeEventReason>
export type TagsInputRootRejectEventReason = TagsInputChangeReason
export type TagsInputRootRejectEventDetails = ChangeEventDetails<TagsInputRootRejectEventReason>
export type TagsInputRootLabels = TagsInputLabels
export type TagsInputRootRejection = TagsInputRejection
export type TagsInputRootValidate = TagsInputValidate

export interface TagsInputRootProps extends PartProps<TagsInputRootState> {
  /** The tags. Use when controlled. */
  value?: readonly string[] | undefined
  /** The tags when the component is initially rendered. Use when uncontrolled. */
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
  /** The text of the Input. Use when controlled. */
  inputValue?: string | undefined
  /** The text of the Input when the component is initially rendered. */
  defaultInputValue?: string | undefined
  /** Event handler called when the text of the Input changes. */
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
  /** Event handler called with the entries of a gesture that were not added, each with its errors. */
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
  /** Whether a move may happen. */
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
  /** Identifies the field when a form is submitted: one value per tag. */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden inputs.
   * Useful when the component is rendered outside the form.
   */
  form?: string | undefined
  /** A ref to add text from the app (a picked suggestion). */
  actionsRef?: { current: TagsInputRootActions | null } | undefined
  /**
   * The texts, in English by default. `{name}`, `{count}`, `{max}` and `{previous}` are replaced;
   * an empty text is not announced.
   */
  labels?: Partial<TagsInputLabels> | undefined
}

export interface TagsInputListState extends TagsInputRootState {}

export interface TagsInputListProps extends PartProps<TagsInputListState> {}

export interface TagsInputTagState extends TagListTagState {
  /** Whether the tag is being edited. */
  editing: boolean
}

export interface TagsInputTagProps extends PartProps<TagsInputTagState> {
  /** The tag's text: the entry of `value` this tag shows. */
  value: string
  /** The name the announcements read. By default the text of `TagsInput.TagText`. */
  label?: string | undefined
  /**
   * Whether the tag should ignore user interaction. It stays focusable and is never removed,
   * edited or moved.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the tag can be removed by a key, by `TagsInput.TagRemove` or by `TagsInput.Clear`.
   * @default true
   */
  removable?: boolean | undefined
}

export interface TagsInputTagContentState extends TagsInputTagState {}

export interface TagsInputTagContentProps extends PartProps<TagsInputTagContentState> {}

export interface TagsInputTagTextState extends TagsInputTagState {}

export interface TagsInputTagTextProps extends PartProps<TagsInputTagTextState> {}

export interface TagsInputTagRemoveState {
  /**
   * Whether the button removes nothing: the tag is disabled or locked, or the component is
   * disabled or read-only.
   */
  disabled: boolean
}

export interface TagsInputTagRemoveProps extends PartProps<TagsInputTagRemoveState> {
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface TagsInputTagEditInputState extends TagsInputTagState {}

export interface TagsInputTagEditInputProps extends PartProps<TagsInputTagEditInputState> {}

export interface TagsInputInputState extends TagsInputRootState {
  /** The first error of the last refused entry, until the text changes. */
  rejected: TagsInputError | null
}

export interface TagsInputInputProps extends PartProps<TagsInputInputState> {}

export interface TagsInputClearState extends TagsInputActionState {
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether there is something to clear. */
  visible: boolean
  /** The transition status of the component. */
  transitionStatus: TransitionStatus
}

export interface TagsInputClearProps extends PartProps<TagsInputClearState> {
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
  /**
   * Whether the component should remain mounted in the DOM when there is nothing to clear.
   * @default false
   */
  keepMounted?: boolean | undefined
}
