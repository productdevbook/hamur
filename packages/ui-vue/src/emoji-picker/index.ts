import { createTextVNode, h, useId } from 'vue'
import type { PropType, VNode } from 'vue'
import type {
  EmojiPickerCell,
  EmojiPickerEmoji,
  EmojiPickerGroup as GroupModel,
  EmojiPickerRow as RowModel,
  EmojiPickerSelectEventDetails,
  EmojiPickerSkinTone as SkinToneModel,
  EmojiPickerValueEventDetails,
} from '@hamur/ui-core'
import {
  emojiPickerPrimitive,
  emojiPickerTags,
  getEmojiPickerView,
} from '@hamur/ui-dom/emoji-picker'
import type { EmojiPickerView } from '@hamur/ui-dom/emoji-picker'
import { useDirection } from '../direction'
import { hideLabelling, labelledLife } from '../labelledLife'
import { withProps } from '../listbox/lives'
import { createParts, useOption, usePart } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { rootControl } from '../primitive-form'

export type { EmojiData, EmojiPickerCell, EmojiPickerEmoji } from '@hamur/ui-core'

export interface EmojiPickerRootState {
  /** Whether the data is loading. */
  loading: boolean
  /** Whether nothing matches the search or the data has no emoji. */
  empty: boolean
  /** Whether a search is active. */
  searching: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether the user should be unable to change the value. */
  readOnly: boolean
  /** The number of emoji shown. */
  count: number
}
export interface EmojiPickerSearchState {
  searching: boolean
  disabled: boolean
}
export interface EmojiPickerSearchClearState {
  disabled: boolean
  searching: boolean
}
export interface EmojiPickerCategoriesState {}
export interface EmojiPickerCategoryState {}
export interface EmojiPickerViewportState {}
export interface EmojiPickerLoadingState {}
export interface EmojiPickerErrorState {}
export interface EmojiPickerEmptyState {}
export interface EmojiPickerListState {}
export interface EmojiPickerGroupState {}
export interface EmojiPickerGroupLabelState {}
export interface EmojiPickerRowState {}
export interface EmojiPickerItemState {
  /** Whether the emoji is highlighted. */
  highlighted: boolean
  /** Whether the emoji is the value. */
  selected: boolean
  /** Whether the emoji is a custom image. */
  custom: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}
export interface EmojiPickerActiveEmojiState {
  active: boolean
  emoji: string
  name: string
  value: string
  custom: boolean
  src: string | null
}
export interface EmojiPickerSkinToneState {}
export interface EmojiPickerSkinToneItemState {
  checked: boolean
  disabled: boolean
  tone: SkinToneModel
}

export type EmojiPickerRootEmojiSelectEventDetails = EmojiPickerSelectEventDetails
export type EmojiPickerRootValueChangeEventDetails = EmojiPickerValueEventDetails
export type EmojiPickerRootEmojiSelectEvent = EmojiPickerEmoji

export const EmojiPickerRootDataAttributes = {
  loading: 'data-loading',
  empty: 'data-empty',
  searching: 'data-searching',
  disabled: 'data-disabled',
  readOnly: 'data-readonly',
  required: 'data-required',
} as const

export const EmojiPickerItemDataAttributes = {
  highlighted: 'data-highlighted',
  selected: 'data-selected',
  custom: 'data-custom',
  disabled: 'data-disabled',
} as const

const root = rootControl({
  displayName: 'EmojiPicker',
  before() {
    const direction = useDirection()
    return () => ({ direction: direction.value })
  },
})

const capability: RootCapability = {
  ...root,
  setup(instance, props, attrs, expose, sync) {
    const control = root.setup(instance, props, attrs, expose, sync)
    const status = usePart(instance, 'status', 'div')
    return {
      ...control,
      attrs: (rest) => control.attrs(hideLabelling(rest)),
      after: () => [...control.after(), status({}, {})],
    }
  },
}

export interface EmojiPickerListSlot {
  /** The groups to render, with the rows of the window. */
  groups: GroupModel[]
  /** The number of emoji shown. */
  count: number
}

const text = (value: string) => createTextVNode(value)

const keyed: PartLife = (_instance, props) => {
  const key = useId()
  return { props: withProps(props, { partKey: () => key }) }
}

const listLife: PartLife<{}, { default?: (list: EmojiPickerListSlot) => VNode[] }> = (
  instance,
  props,
  attrs,
  element,
  expose,
) => {
  const view = useOption(instance, (state, options) =>
    getEmojiPickerView(state, options),
  )
  const named = labelledLife()(instance, props, attrs, element, expose)!
  return {
    ...named,
    children: (slot) => () => {
      const current: EmojiPickerView = view.value
      if (current.status !== 'ready') return []
      const groups = current.window.groups
      if (slot) return (slot as any)({ groups, count: current.count })
      return groups.map((group) => h(parts.Group, { key: group.id, group }))
    },
  }
}

const groupLife: PartLife = (instance, props, attrs, element, expose) => {
  const own = keyed(instance, props, attrs, element, expose)!
  return {
    ...own,
    children: (slot) => () => {
      const group = props.group as GroupModel | undefined
      if (!group) return []
      if (slot) return (slot as any)({ group, rows: group.rows })
      return [
        h(parts.GroupLabel, { key: 'label', group }),
        ...group.rows.map((row) => h(parts.Row, { key: row.index, row })),
      ]
    },
  }
}
groupLife.props = { group: { type: Object as PropType<object>, default: undefined } }

const groupLabelLife: PartLife = (instance, props, attrs, element, expose) => {
  const own = keyed(instance, props, attrs, element, expose)!
  return {
    ...own,
    children: (slot) => () => {
      const group = props.group as GroupModel | undefined
      if (!group) return []
      return slot ? (slot as any)({ group }) : [text(group.label)]
    },
  }
}
groupLabelLife.props = { group: { type: Object as PropType<object>, default: undefined } }

const rowLife: PartLife = (instance, props, attrs, element, expose) => {
  const own = keyed(instance, props, attrs, element, expose)!
  return {
    ...own,
    children: (slot) => () => {
      const row = props.row as RowModel | undefined
      if (!row) return []
      if (slot) return (slot as any)({ row, cells: row.cells })
      return row.cells.map((cell) => h(parts.Item, { key: cell.key, cell }))
    },
  }
}
rowLife.props = { row: { type: Object as PropType<object>, default: undefined } }

const itemLife: PartLife = (instance, props, attrs, element, expose) => {
  const own = keyed(instance, props, attrs, element, expose)!
  return {
    ...own,
    children: (slot) => (arg) => {
      const cell = props.cell as EmojiPickerCell | undefined
      if (!cell) return []
      if (slot) return (slot as any)({ ...arg.state, ...arg, cell })
      return cell.custom && cell.entry.src
        ? [h('img', { src: cell.entry.src, alt: '', draggable: false })]
        : [text(cell.emoji)]
    },
  }
}
itemLife.props = { cell: { type: Object as PropType<object>, default: undefined } }

const labelled = labelledLife()

const parts = createParts(emojiPickerPrimitive, emojiPickerTags, capability, {
  search: labelled,
  searchClear: labelled,
  categories: labelled,
  category: keyed,
  skinTone: labelled,
  skinToneItem: keyed,
  list: listLife,
  group: groupLife,
  groupLabel: groupLabelLife,
  row: rowLife,
  item: itemLife,
})

/**
 * Groups all parts of the emoji picker. Loads the emoji data, holds the search, skin tone and
 * value, and renders a `<div>` element, followed by the status region.
 */
export const EmojiPickerRoot = parts.Root

/** The search field. Renders an `<input>` element. */
export const EmojiPickerSearch = parts.Search

/** Clears the search. Renders a `<button>` element. */
export const EmojiPickerSearchClear = parts.SearchClear

/** The toolbar of category buttons. Renders a `<div>` element. */
export const EmojiPickerCategories = parts.Categories

/** A button that scrolls to a group. Renders a `<button>` element. */
export const EmojiPickerCategory = parts.Category

/** The scrolling area of the grid. Renders a `<div>` element. */
export const EmojiPickerViewport = parts.Viewport

/** Content shown while the data loads. Renders a `<div>` element. */
export const EmojiPickerLoading = parts.Loading

/** Content shown when the data failed to load. Renders a `<div>` element. */
export const EmojiPickerError = parts.Error

/** Content shown when nothing matches the search. Renders a `<div>` element. */
export const EmojiPickerEmpty = parts.Empty

/** The grid of emoji. Renders a `<div>` element. */
export const EmojiPickerList = parts.List

/** A group of rows. Renders a `<div>` element. */
export const EmojiPickerGroup = parts.Group

/** The label of a group. Renders a `<div>` element. */
export const EmojiPickerGroupLabel = parts.GroupLabel

/** A row of emoji. Renders a `<div>` element. */
export const EmojiPickerRow = parts.Row

/** One emoji. Renders a `<div>` element. */
export const EmojiPickerItem = parts.Item

/** A preview of the highlighted emoji. Renders a `<div>` element. */
export const EmojiPickerActiveEmoji = parts.ActiveEmoji

/** The skin tone radio group. Renders a `<div>` element. */
export const EmojiPickerSkinTone = parts.SkinTone

/** One skin tone radio. Renders a `<button>` element. */
export const EmojiPickerSkinToneItem = parts.SkinToneItem

export const EmojiPicker: {
  Root: typeof EmojiPickerRoot
  Search: typeof EmojiPickerSearch
  SearchClear: typeof EmojiPickerSearchClear
  Categories: typeof EmojiPickerCategories
  Category: typeof EmojiPickerCategory
  Viewport: typeof EmojiPickerViewport
  Loading: typeof EmojiPickerLoading
  Error: typeof EmojiPickerError
  Empty: typeof EmojiPickerEmpty
  List: typeof EmojiPickerList
  Group: typeof EmojiPickerGroup
  GroupLabel: typeof EmojiPickerGroupLabel
  Row: typeof EmojiPickerRow
  Item: typeof EmojiPickerItem
  ActiveEmoji: typeof EmojiPickerActiveEmoji
  SkinTone: typeof EmojiPickerSkinTone
  SkinToneItem: typeof EmojiPickerSkinToneItem
} = {
  Root: EmojiPickerRoot,
  Search: EmojiPickerSearch,
  SearchClear: EmojiPickerSearchClear,
  Categories: EmojiPickerCategories,
  Category: EmojiPickerCategory,
  Viewport: EmojiPickerViewport,
  Loading: EmojiPickerLoading,
  Error: EmojiPickerError,
  Empty: EmojiPickerEmpty,
  List: EmojiPickerList,
  Group: EmojiPickerGroup,
  GroupLabel: EmojiPickerGroupLabel,
  Row: EmojiPickerRow,
  Item: EmojiPickerItem,
  ActiveEmoji: EmojiPickerActiveEmoji,
  SkinTone: EmojiPickerSkinTone,
  SkinToneItem: EmojiPickerSkinToneItem,
}
