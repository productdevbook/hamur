import { defineComponent, h, useId, watch } from 'vue'
import type { PropType, Ref, SlotsType, VNode } from 'vue'
import type { SlotStateOf } from '@hamur/ui-core/primitive/index'
import { autocompleteTags } from '@hamur/ui-dom/autocomplete'
import {
  createSpotlightCommandOptions,
  createSpotlightHandle,
  SpotlightHandle,
  spotlightCommandPrimitive,
  spotlightPrimitive,
  spotlightTags,
} from '@hamur/ui-dom/spotlight'
import { injectInstance } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { popupParts } from '../primitive-popup'
import { anchoredPopupParts } from '../primitive-popup-anchored'
import { useSelect } from '../primitive-form'
import { useSelect as useState } from '../primitive'
import { autocompleteRootCapability } from '../combobox/capability'
import {
  ComboboxCollection,
  emptyLife,
  groupLabelLife,
  groupLife,
  inputLife,
  itemLife,
  liveLife,
  listLife,
} from '../combobox/lives'
import { ComboboxSeparator } from '../combobox/base'
import { withState } from '../listbox/lives'

const root = popupParts(spotlightPrimitive, spotlightTags, 'Spotlight')
const OUTSIDE =
  'Base UI: SpotlightRootContext is missing. Spotlight parts must be placed within <Spotlight.Root>.'

const selections = new WeakMap<object, Ref<Record<string, any>>>()

const commandRoot: RootCapability = {
  ...autocompleteRootCapability,
  outside: OUTSIDE,
  before(props, attrs, changes) {
    const base = autocompleteRootCapability.before!(props, attrs, changes)
    const spotlight = injectInstance(spotlightPrimitive)!
    const selector = createSpotlightCommandOptions(spotlight)
    const options = useSelect(spotlight, (view) => selector(view.state, view.options))
    selections.set(props, options)
    return () => ({ ...base(), ...options.value })
  },
  setup(instance, props, attrs, expose, sync) {
    watch(selections.get(props)!, () => sync?.(), { flush: 'sync' })
    return autocompleteRootCapability.setup(instance, props, attrs, expose, sync)
  },
}

interface SpotlightStatusState {
  count: number
  settled: boolean
}

const statusLife: PartLife<
  {},
  { default?: (slot: SpotlightStatusState & { state: SpotlightStatusState }) => VNode[] }
> = (instance, props, attrs, element, expose) => {
  liveLife(instance, props, attrs, element, expose)
  const settled = useState(instance, (state) => Boolean(state.settled))
  return {
    children: (slot) => (slot ? (arg) => (settled.value ? withState(slot)(arg) : []) : slot),
  }
}

const item: PartLife = (...args) => itemLife(...args)
item.props = { index: { type: Number, default: undefined } }
const group: PartLife = (...args) => groupLife(...args)
group.props = { items: { type: Array as PropType<readonly any[]>, default: undefined } }

const command = anchoredPopupParts(
  spotlightCommandPrimitive,
  autocompleteTags,
  'Spotlight',
  {},
  {
    capability: commandRoot,
    commits: true,
    bindFirst: true,
    lives: {
      input: inputLife,
      list: listLife,
      group,
      groupLabel: groupLabelLife,
      item,
      empty: emptyLife,
      status: statusLife,
    },
  },
)

const Popup = root.Popup

export const SpotlightCollection = /* @__PURE__ */ defineComponent({
  name: 'SpotlightCollection',
  setup(_, { slots }) {
    if (!injectInstance(spotlightCommandPrimitive)) throw new Error(OUTSIDE)
    return () => h(ComboboxCollection, null, slots)
  },
})

/**
 * A container for the spotlight contents: the dialog, which holds the search input and the list.
 * Renders a `<div>` element.
 */
export const SpotlightPopup = /* @__PURE__ */ defineComponent({
  name: 'SpotlightPopup',
  inheritAttrs: false,
  props: {
    className: { type: null as unknown as PropType<unknown>, default: undefined },
    style: { type: null as unknown as PropType<unknown>, default: undefined },
    render: { type: null as unknown as PropType<unknown>, default: undefined },
    initialFocus: { type: null as unknown as PropType<unknown>, default: undefined },
    finalFocus: { type: null as unknown as PropType<unknown>, default: undefined },
  },
  slots: Object as SlotsType<{
    default?: (slot: { state: SlotStateOf<typeof spotlightPrimitive, 'popup'> }) => VNode[]
  }>,
  setup(props: Record<string, unknown>, { attrs, slots }) {
    const id = `base-ui-${useId()}`
    return () =>
      h(
        Popup as never,
        { ...attrs, ...props },
        {
          default: (arg: unknown) => [
            h(command.Root as never, { id }, { default: () => slots.default?.(arg as never) }),
          ],
        },
      )
  },
})

export const SpotlightRoot = root.Root
export const SpotlightTrigger = root.Trigger
export const SpotlightPortal = root.Portal
export const SpotlightBackdrop = root.Backdrop
export const SpotlightViewport = root.Viewport
export const SpotlightTitle = root.Title
export const SpotlightDescription = root.Description
export const SpotlightClose = root.Close
export const SpotlightInput = command.Input
export const SpotlightList = command.List
export const SpotlightGroup = command.Group
export const SpotlightGroupLabel = command.GroupLabel
export const SpotlightItem = command.Item
export const SpotlightSeparator = ComboboxSeparator
export const SpotlightEmpty = command.Empty
export const SpotlightStatus = command.Status

export { SpotlightHandle, createSpotlightHandle }

export const Spotlight: {
  Root: typeof SpotlightRoot
  Trigger: typeof SpotlightTrigger
  Portal: typeof SpotlightPortal
  Backdrop: typeof SpotlightBackdrop
  Viewport: typeof SpotlightViewport
  Popup: typeof SpotlightPopup
  Title: typeof SpotlightTitle
  Description: typeof SpotlightDescription
  Close: typeof SpotlightClose
  Input: typeof SpotlightInput
  List: typeof SpotlightList
  Group: typeof SpotlightGroup
  GroupLabel: typeof SpotlightGroupLabel
  Collection: typeof SpotlightCollection
  Item: typeof SpotlightItem
  Separator: typeof SpotlightSeparator
  Empty: typeof SpotlightEmpty
  Status: typeof SpotlightStatus
  Handle: typeof SpotlightHandle
  createHandle: typeof createSpotlightHandle
} = {
  Root: SpotlightRoot,
  Trigger: SpotlightTrigger,
  Portal: SpotlightPortal,
  Backdrop: SpotlightBackdrop,
  Viewport: SpotlightViewport,
  Popup: SpotlightPopup,
  Title: SpotlightTitle,
  Description: SpotlightDescription,
  Close: SpotlightClose,
  Input: SpotlightInput,
  List: SpotlightList,
  Group: SpotlightGroup,
  GroupLabel: SpotlightGroupLabel,
  Collection: SpotlightCollection,
  Item: SpotlightItem,
  Separator: SpotlightSeparator,
  Empty: SpotlightEmpty,
  Status: SpotlightStatus,
  Handle: SpotlightHandle,
  createHandle: createSpotlightHandle,
}
