import { defineComponent, h, inject, isVNode, provide } from 'vue'
import type { InjectionKey, PropType } from 'vue'
import type {
  MentionInputActions,
  MentionInputChangeEventDetails,
  MentionInputInsertEventDetails,
  MentionInputLabels,
  MentionInputQuery,
  MentionInputRootState,
  MentionInputTrigger,
} from '@hamur/ui-core'
import {
  mentionInputKind,
  mentionInputPrimitive,
  mentionInputTags,
} from '@hamur/ui-dom/mention-input'
import { useBaseUiId, useFieldContext, useLabelableContext } from '../internals'
import { useDirection } from '../direction-provider'
import { useOption, usePart } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { modelChange } from '../primitive'
import { anchoredPopupParts } from '../primitive-popup-anchored'
import { assignRef } from '../style'
import { withId, withProps } from '../listbox/lives'
import {
  ComboboxArrow,
  ComboboxCollection,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxItem,
  ComboboxList,
  ComboboxPopup,
  ComboboxPortal,
  ComboboxPositioner,
  ComboboxRow,
  ComboboxSeparator,
} from '../combobox/base'
import type { ComboboxOpenChangeEventDetails } from '../combobox/base'
import { comboboxRoot } from '../combobox/capability'

export type { MentionInputLabels, MentionInputQuery, MentionInputTrigger }
export { DEFAULT_MENTION_INPUT_LABELS } from '@hamur/ui-core'

export type MentionInputRootChangeEventDetails = MentionInputChangeEventDetails
export type MentionInputRootOpenChangeEventDetails = ComboboxOpenChangeEventDetails
export type MentionInputRootInsertEventDetails = MentionInputInsertEventDetails
export interface MentionInputRootActions extends MentionInputActions {}
export type { MentionInputRootState }

type InputRefProp =
  | ((input: HTMLTextAreaElement | HTMLInputElement | null) => void)
  | {
      current: HTMLTextAreaElement | HTMLInputElement | null
    }

/** The Root's `inputRef`, which the Input assigns its element to. */
const InputRefKey: InjectionKey<() => InputRefProp | undefined> = Symbol('MentionInputRef')

const combobox = comboboxRoot(mentionInputKind, false)

/**
 * The Combobox's root over the Mention Input's text, with the status region the controller
 * announces into after it. `value` is a model Vue spells `v-model:value`, which the primitive does
 * not flag as controlled.
 */
const root: RootCapability<{ inputRef?: InputRefProp | undefined }> = {
  ...combobox,
  displayName: 'MentionInput',
  afterBinds: true,
  outside:
    'Base UI: MentionInputRootContext is missing. MentionInput parts must be placed within <MentionInput.Root>.',
  props: { inputRef: { type: [Object, Function], default: undefined } },
  before(props, attrs, changes) {
    changes.onValueChange = modelChange(props, attrs, 'value')
    provide(InputRefKey, () => props.inputRef as InputRefProp | undefined)
    return combobox.before!(props, attrs, changes)
  },
  setup(instance, props, attrs, expose, sync) {
    const control = combobox.setup(instance, props, attrs, expose, sync)
    const status = usePart(instance, 'status', 'div')
    return { ...control, after: () => [...control.after(), status({}, {})] }
  },
}

/**
 * The text field the mentions are typed into, on the Combobox store's reference props. Its
 * `id`, `$el`, the Field's label and validation, and the Root's `inputRef` are the Vue side.
 */
const inputLife: PartLife = (instance, props, attrs, element, expose) => {
  const field = useFieldContext()
  const labelable = useLabelableContext()
  const inputRef = inject(InputRefKey, () => undefined)
  const rootId = useOption(instance, (_state, options) => options.id as string | undefined)
  const id = useBaseUiId(() => (props.id as string | undefined) ?? rootId.value)
  expose?.({
    get $el() {
      return element() ?? null
    },
  })
  const disabled = () =>
    Boolean(
      field.disabled.value ||
      (instance.options as { disabled?: boolean }).disabled ||
      props.disabled,
    )
  const own = withId(attrs, () => id.value)
  return {
    props: withProps(props, {
      fieldLabelId: () => labelable.labelId.value,
      multiline: () => !(isVNode(props.render) && props.render.type === 'input'),
    }),
    get attrs() {
      void field.state.value
      return field.validation.getValidationProps(disabled(), { ...own, id: id.value })
    },
    ref: (target) => assignRef(inputRef(), (target as HTMLTextAreaElement | undefined) ?? null),
  }
}
inputLife.props = { id: { type: String, default: undefined } }

const parts = anchoredPopupParts(
  mentionInputPrimitive,
  mentionInputTags,
  'MentionInput',
  {},
  { capability: root, commits: true, bindFirst: true, lives: { input: inputLife } },
)

/**
 * Groups all parts of the mention input: a text field that suggests items after a trigger
 * character. Doesn't render its own HTML element; the status region is rendered after its
 * children.
 */
export const MentionInputRoot = parts.Root

/**
 * The text field the mentions are typed into, on the Combobox store's reference props.
 * Renders a `<textarea>` element, or a single-line `<input>` with `render`.
 */
export const MentionInputInput = parts.Input

/** Positions the popup against the trigger character in the field. Renders a `<div>` element. */
export const MentionInputPositioner = /* @__PURE__ */ defineComponent({
  name: 'MentionInputPositioner',
  inheritAttrs: false,
  props: {
    /** How to align the popup relative to the specified side. */
    align: { type: String as PropType<any>, default: 'start' },
    anchor: { type: null as unknown as PropType<any>, default: undefined },
  },
  setup(props, { attrs, expose, slots }) {
    const direction = useDirection()
    let inner: { $el?: Element | null } | null = null
    expose({
      get $el() {
        return inner?.$el ?? null
      },
    })
    const setInner = (value: any) => {
      inner = value
    }
    return () =>
      h(
        ComboboxPositioner,
        { dir: direction.value, ...attrs, align: props.align, anchor: props.anchor, ref: setInner },
        slots,
      )
  },
})

export const MentionInputPortal = ComboboxPortal
export const MentionInputPopup = ComboboxPopup
export const MentionInputArrow = ComboboxArrow
export const MentionInputList = ComboboxList
export const MentionInputItem = ComboboxItem
export const MentionInputEmpty = ComboboxEmpty
export const MentionInputGroup = ComboboxGroup
export const MentionInputGroupLabel = ComboboxGroupLabel
export const MentionInputRow = ComboboxRow
export const MentionInputSeparator = ComboboxSeparator
export { ComboboxCollection as MentionInputCollection }

export const MentionInput = {
  Root: MentionInputRoot,
  Input: MentionInputInput,
  Portal: MentionInputPortal,
  Positioner: MentionInputPositioner,
  Popup: MentionInputPopup,
  Arrow: MentionInputArrow,
  List: MentionInputList,
  Item: MentionInputItem,
  Empty: MentionInputEmpty,
  Group: MentionInputGroup,
  GroupLabel: MentionInputGroupLabel,
  Collection: ComboboxCollection,
  Row: MentionInputRow,
  Separator: MentionInputSeparator,
}
