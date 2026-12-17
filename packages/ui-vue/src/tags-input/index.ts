import { createTextVNode, defineComponent, getCurrentInstance, h } from 'vue'
import type { PropType } from 'vue'
import type {
  ChangeEventDetails,
  FieldRootState,
  TagsInputActionState,
  TagsInputChangeReason,
  TagsInputError,
  TagsInputInputValueChangeReason,
  TagsInputLabels,
  TagsInputRejection,
  TagsInputValidate,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  TagsInputFieldLink,
  getTagsInputCount,
  tagsInputPrimitive,
  tagsInputTags,
} from '@hamur/ui-dom/tags-input'
import { useBaseUiId, useFieldContext } from '../internals'
import { useDirection } from '../direction'
import { labelledLife } from '../labelledLife'
import { withState } from '../listbox/lives'
import { createParts, renderNow, useOption, usePart } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { groupControl, heldValue, useHiddenInput, useSelect, withoutAttrs } from '../primitive-form'
import { tagLife, tagPartLife } from '../tag-list'
import type { TagListTagState } from '../tag-list'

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
export interface TagsInputListState extends TagsInputRootState {}
export interface TagsInputInputState extends TagsInputRootState {
  /** The first error of the last refused entry, until the text changes. */
  rejected: TagsInputError | null
}
export interface TagsInputTagState extends TagListTagState {
  /** Whether the tag is being edited. */
  editing: boolean
}
export interface TagsInputTagContentState extends TagsInputTagState {}
export interface TagsInputTagTextState extends TagsInputTagState {}
export interface TagsInputTagEditInputState extends TagsInputTagState {}
export interface TagsInputTagRemoveState {
  /**
   * Whether the button removes nothing: the tag is disabled or locked, or the component is
   * disabled or read-only.
   */
  disabled: boolean
}
export interface TagsInputClearState extends TagsInputActionState {
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether there is something to clear. */
  visible: boolean
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface TagsInputRootActions {
  /** Runs `text` through the rules as a list (a picked suggestion); returns whether a tag was added. */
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
export type { TagsInputLabels, TagsInputRejection, TagsInputValidate }

export const TagsInputRootDataAttributes = {
  disabled: 'data-disabled',
  readonly: 'data-readonly',
  required: 'data-required',
  empty: 'data-empty',
  full: 'data-full',
  valid: 'data-valid',
  invalid: 'data-invalid',
  dirty: 'data-dirty',
  touched: 'data-touched',
  filled: 'data-filled',
  focused: 'data-focused',
  pending: 'data-pending',
} as const

export const TagsInputTagDataAttributes = {
  highlighted: 'data-highlighted',
  disabled: 'data-disabled',
  removable: 'data-removable',
  editing: 'data-editing',
  moving: 'data-moving',
  dropTarget: 'data-drop-target',
  dragging: 'data-dragging',
} as const

export const TagsInputInputDataAttributes = {
  rejected: 'data-rejected',
  pending: 'data-pending',
} as const

const selectValue = (view: { state: { value: readonly string[] } }) => view.state.value

/** A hidden input that submits one tag under the name. */
const NameInput = /* @__PURE__ */ defineComponent({
  name: 'TagsInputNameInput',
  props: {
    instance: { type: Object as PropType<AnyInstance>, required: true },
    index: { type: Number, required: true },
  },
  setup(props) {
    const part = usePart(props.instance, 'nameInput', 'input')
    return () => part({ partKey: props.index }, {})
  },
})

/** One hidden input per tag, which follows the value. */
const NameInputs = /* @__PURE__ */ defineComponent({
  name: 'TagsInputNameInputs',
  props: { instance: { type: Object as PropType<AnyInstance>, required: true } },
  setup(props) {
    const value = useSelect(props.instance, selectValue)
    return () =>
      value.value.map((_, index) => h(NameInput, { key: index, instance: props.instance, index }))
  },
})

const group = groupControl(TagsInputFieldLink, { scoped: false, labelableId: true })
const heldTags = heldValue('value')
const heldText = heldValue('inputValue')
const roots = new WeakMap<object, { render?: () => void }>()

/**
 * The Root is its Field's control (the Input is the labelled element), with the hidden inputs as
 * its last children and the status region as its next sibling, so its `$el` is the Root's element.
 * Its `flush` renders a change in the event that made it, so an edit starts with the TagEditInput
 * there to focus. It binds once mounted (`late`): its Tags have registered.
 */
const root: RootCapability = {
  props: {},
  late: true,
  before(props, attrs, changes) {
    const own: { render?: () => void } = {}
    roots.set(props, own)
    const direction = useDirection()
    const tags = heldTags.before(props, attrs, changes)
    const text = heldText.before(props, attrs, changes)
    return () => ({
      ...tags(),
      ...text(),
      direction: direction.value,
      flush: (fn: () => void) => {
        fn()
        own.render?.()
      },
    })
  },
  setup(instance, props, attrs, expose, sync) {
    const vm = getCurrentInstance()!
    roots.get(props)!.render = () => renderNow(instance, vm)
    heldTags.sync(props, sync)
    heldText.sync(props, sync)
    const control = group.setup(instance, props, attrs, expose, sync)
    const { validation } = useFieldContext()
    const hidden = useHiddenInput(instance, validation, () => undefined, 'hiddenInput')
    const status = usePart(instance, 'status', 'div')
    let element: Element | undefined
    expose({
      get $el() {
        return element ?? null
      },
    })
    return {
      ...control,
      element: (next) => void (element = next),
      end: () => [hidden({}, {}), h(NameInputs, { instance })].filter(Boolean) as never,
      after: () => [status({}, {})],
    }
  },
}

/**
 * The Input is followed by the count text that describes it (`aria-describedby`, unless the author
 * gives one), and its `$el` is the input.
 */
const inputLife: PartLife = (instance, props, attrs, element, expose) => {
  const countId = useBaseUiId()
  const count = usePart(instance, 'count', 'span')
  const text = useOption(instance, getTagsInputCount as never) as { value: string }
  expose?.({
    get $el() {
      return element() ?? null
    },
  })
  return {
    attrs: withoutAttrs(attrs, [], {
      get 'aria-describedby'() {
        return attrs['aria-describedby'] ?? countId.value
      },
    }),
    after: () => [count({}, { id: countId.value }, () => [createTextVNode(text.value)])],
  }
}

const clearLife: PartLife = () => ({ children: (slot) => slot && withState(slot) })

const parts = createParts(tagsInputPrimitive, tagsInputTags, root, {
  list: labelledLife(),
  tag: tagLife({ disabled: false, removable: true } as const),
  tagContent: tagPartLife('TagsInput', 'tagContent'),
  tagText: tagPartLife('TagsInput', 'tagText'),
  tagEditInput: tagPartLife('TagsInput', 'tagEditInput'),
  tagRemove: tagPartLife('TagsInput', 'tagRemove'),
  input: inputLife,
  clear: clearLife,
})

/**
 * Groups all parts of the tags input: a text field whose value is the list of tags typed into
 * it. Renders a `<div>` element with the hidden inputs, followed by the status region.
 */
export const TagsInputRoot = parts.Root

/**
 * The tags: a grid with one row per tag, a group while there are none. Place it before the
 * Input. Renders a `<div>` element.
 */
export const TagsInputList = parts.List

/**
 * A tag: a row of the List with its one cell (`TagsInput.TagContent`).
 * Renders a `<div>` element.
 */
export const TagsInputTag = parts.Tag

/**
 * The one cell of a tag: its text, its edit input and its remove button.
 * Renders a `<div>` element.
 */
export const TagsInputTagContent = parts.TagContent

/**
 * The text of a tag: it names the tag. Renders the tag's value when it has no children, and is
 * not rendered while the tag is being edited. Renders a `<span>` element.
 */
export const TagsInputTagText = parts.TagText

/**
 * A button that removes its tag. Named "Remove" and the tag's text.
 * Renders a `<button>` element.
 */
export const TagsInputTagRemove = parts.TagRemove

/**
 * The text field that edits a tag in place. Rendered only while its tag is being edited, in
 * place of `TagsInput.TagText`: Enter or a blur saves, Escape cancels.
 * Renders an `<input>` element.
 */
export const TagsInputTagEditInput = parts.TagEditInput

/**
 * The text field new tags are typed into. Place it after the List. It is described by the count
 * of tags, rendered as its next sibling. Renders an `<input>` element.
 */
export const TagsInputInput = parts.Input

/**
 * Removes every removable tag and the Input's text, then focuses the Input. Rendered while there
 * is something to clear. It has no default name: give it one. Renders a `<button>` element.
 */
export const TagsInputClear = parts.Clear

export const TagsInput = {
  Root: TagsInputRoot,
  List: TagsInputList,
  Tag: TagsInputTag,
  TagContent: TagsInputTagContent,
  TagText: TagsInputTagText,
  TagRemove: TagsInputTagRemove,
  TagEditInput: TagsInputTagEditInput,
  Input: TagsInputInput,
  Clear: TagsInputClear,
}
