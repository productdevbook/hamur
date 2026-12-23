import { defineComponent, h } from 'vue'
import type { PropType } from 'vue'
import type {
  TokenFieldActions,
  TokenFieldChangeEventDetails,
  TokenFieldInsertEventDetails,
  TokenFieldRootState,
  TokenFieldSubmitEventDetails,
} from '@hamur/ui-core'
import {
  getTokenFieldHTML,
  getTokenFieldRootState,
  tokenFieldKind,
  tokenFieldPrimitive,
  tokenFieldTags,
} from '@hamur/ui-dom/token-field'
import { useBaseUiId, useFieldContext, useLabelableContext } from '../internals'
import { useDirection } from '../direction-provider'
import { useOption, usePart } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { modelChange } from '../primitive'
import { anchoredPopupParts } from '../primitive-popup-anchored'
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

export type {
  TokenFieldValue,
  TokenFieldSegment,
  TokenFieldTextSegment,
  TokenFieldToken,
  TokenFieldTokenInit,
  TokenFieldSelection,
  TokenFieldTriggerProp,
  TokenFieldQuery,
  TokenFieldLabels,
  MentionInputTrigger as TokenFieldTrigger,
} from '@hamur/ui-core'
export {
  DEFAULT_TOKEN_FIELD_LABELS,
  EMPTY_TOKEN_FIELD_VALUE,
  createTokenFieldToken,
  isTokenFieldToken,
  getTokenFieldText,
} from '@hamur/ui-core'
export type { TokenFieldTokenProps } from '@hamur/ui-dom/token-field'

export type TokenFieldRootChangeEventDetails = TokenFieldChangeEventDetails
export type TokenFieldRootOpenChangeEventDetails = ComboboxOpenChangeEventDetails
export type TokenFieldRootInsertEventDetails = TokenFieldInsertEventDetails
export type TokenFieldRootSubmitEventDetails = TokenFieldSubmitEventDetails
export interface TokenFieldRootActions extends TokenFieldActions {}
export type { TokenFieldRootState }

const combobox = comboboxRoot(tokenFieldKind, false, 'textarea')

/**
 * The Combobox's root over the Token Field's content, with the two status regions the controller
 * announces into after it. `value` is a model Vue spells `v-model:value`, which the primitive does
 * not flag as controlled.
 */
const root: RootCapability = {
  ...combobox,
  displayName: 'TokenField',
  afterBinds: true,
  outside:
    'Base UI: TokenFieldRootContext is missing. TokenField parts must be placed within <TokenField.Root>.',
  props: {},
  before(props, attrs, changes) {
    changes.onValueChange = modelChange(props, attrs, 'value')
    return combobox.before!(props, attrs, changes)
  },
  setup(instance, props, attrs, expose, sync) {
    const control = combobox.setup(instance, props, attrs, expose, sync)
    const status = usePart(instance, 'status', 'div')
    const tokenStatus = usePart(instance, 'tokenStatus', 'div')
    return {
      ...control,
      after: () => [...control.after(), status({}, {}), tokenStatus({}, {})],
    }
  },
}

/**
 * The editing host of the text and the tokens. Its content is made once: the controller patches it,
 * and Vue writes `innerHTML` again only when the string changes.
 */
const inputLife: PartLife = (instance, props, attrs, element, expose) => {
  const field = useFieldContext()
  const labelable = useLabelableContext()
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
  const options = instance.options as { getTokenProps?: Parameters<typeof getTokenFieldHTML>[1] }
  const innerHTML = getTokenFieldHTML(
    getTokenFieldRootState(instance.state as never, instance.options as never).value,
    options.getTokenProps,
  )
  const own = withId(attrs, () => id.value)
  return {
    props: withProps(props, { fieldLabelId: () => labelable.labelId.value }),
    get attrs() {
      void field.state.value
      return {
        ...field.validation.getValidationProps(disabled(), { ...own, id: id.value }),
        innerHTML,
      }
    },
  }
}
inputLife.props = { id: { type: String, default: undefined } }

const parts = anchoredPopupParts(
  tokenFieldPrimitive,
  tokenFieldTags,
  'TokenField',
  {},
  { capability: root, commits: true, bindFirst: true, lives: { input: inputLife } },
)

/**
 * Groups all parts of the token field: a field of text and tokens that suggests items after a
 * trigger character. Doesn't render its own HTML element; the form's control and the status
 * regions are rendered after its children.
 */
export const TokenFieldRoot = parts.Root

/** The editing host of the text and the tokens. Renders a `<div>` element. */
export const TokenFieldInput = parts.Input

/** Positions the popup against the query in the field. Renders a `<div>` element. */
export const TokenFieldPositioner = /* @__PURE__ */ defineComponent({
  name: 'TokenFieldPositioner',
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

export const TokenFieldPortal = ComboboxPortal
export const TokenFieldPopup = ComboboxPopup
export const TokenFieldArrow = ComboboxArrow
export const TokenFieldList = ComboboxList
export const TokenFieldItem = ComboboxItem
export const TokenFieldEmpty = ComboboxEmpty
export const TokenFieldGroup = ComboboxGroup
export const TokenFieldGroupLabel = ComboboxGroupLabel
export const TokenFieldRow = ComboboxRow
export const TokenFieldSeparator = ComboboxSeparator
export { ComboboxCollection as TokenFieldCollection }

export const TokenField = {
  Root: TokenFieldRoot,
  Input: TokenFieldInput,
  Portal: TokenFieldPortal,
  Positioner: TokenFieldPositioner,
  Popup: TokenFieldPopup,
  Arrow: TokenFieldArrow,
  List: TokenFieldList,
  Item: TokenFieldItem,
  Empty: TokenFieldEmpty,
  Group: TokenFieldGroup,
  GroupLabel: TokenFieldGroupLabel,
  Collection: ComboboxCollection,
  Row: TokenFieldRow,
  Separator: TokenFieldSeparator,
}
