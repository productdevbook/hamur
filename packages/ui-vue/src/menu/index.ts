/**
 * Menu on the popup parts of the generic renderer (`popupParts`, BN-491): the parts, the roots and
 * the lives that give them what the runtime asks of a renderer, the nesting (a submenu's parent,
 * a menubar's link), the filter provider, and the two parts with a model (`v-model:checked`,
 * `v-model:value`).
 */
import {
  computed,
  defineComponent,
  h,
  getCurrentInstance,
  inject,
  mergeProps,
  onMounted,
  onUpdated,
  provide,
  shallowRef,
  useId,
  watch,
} from 'vue'
import type { InjectionKey, PropType, Ref, VNode } from 'vue'
import { isElementDisabled } from '@hamur/ui-utils/isElementDisabled'
import { warn } from '@hamur/ui-utils/warn'
import { getFilter } from '@hamur/ui-dom'
import { MenuHandle, createMenuHandle, menuPrimitive, menuTags } from '@hamur/ui-dom/menu'
import type { MenuParentLink } from '@hamur/ui-dom/menu'
import type { MenuRuntime } from '@hamur/ui-dom/popups/menuRuntime'
import { MENU_FILTER_PART_ERROR } from '@hamur/ui-dom/popups/menuFilter'
import type { FilterDropdownChangeEventDetails } from '@hamur/ui-dom/popups/filterDropdown'
import type { FilterDropdownFilter } from '@hamur/ui-dom/popups/filterDropdown'
import { useBaseUiId } from '../internals'
import { useCompositeItem, useCompositeRootContext } from '../composite'
import { useFloatingParentNodeId, useFloatingTree } from '../tree'
import { Separator } from '../separator'
import type { RenderProp } from '../useRender'
import { useMountTransition } from '../valuePopup'
import { injectInstance, popupRootContext, useSelect } from '../primitive-popup'
import { anchoredPopupParts } from '../primitive-popup-anchored'
import type { PopupRootStore } from '../primitive-popup'
import type { PartLife } from '../primitive'
import { boundedSlot, withId, withProps, withState } from '../listbox/lives'
import { vnodeText } from './text'

export interface MenuChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  preventUnmountOnClose(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

type Props = Record<string, any>

/** The root as the components composing the parts keep it: the popup store of the runtime. */
export type MenuStore<Payload = unknown> = PopupRootStore<Payload>

export interface MenuRootContext {
  readonly store: MenuStore
}

/** Provided by `Menubar` for the menus it holds. */
export const MenubarContextKey: InjectionKey<any> = Symbol('MenubarContext')

/** Provided by a group for its label: sets the id the group is labelled by. */
export const MenuGroupKey: InjectionKey<
  (id: string | undefined | ((id: string | undefined) => string | undefined)) => void
> = Symbol('MenuGroup')

interface RadioGroupContext {
  readonly key?: string | undefined
  readonly disabled: { readonly value: boolean }
  readonly value?: unknown
  setValue?(value: any, details: any): void
}
/** Provided by a radio group for its items. */
export const MenuRadioGroupKey: InjectionKey<RadioGroupContext> = Symbol('MenuRadioGroup')

export const elementProps = {
  render: { type: [Object, Function] as PropType<RenderProp<any>>, default: undefined },
}

/** A computed read of a store selector. */
export function select<T = any>(
  store: Ref<MenuStore<any>> | MenuStore<any>,
  key: string,
  ...args: (() => unknown)[]
) {
  return computed<T>(() => {
    const target = 'value' in store ? (store.value as MenuStore<any>) : store
    return target.read(key, ...args.map((arg) => arg())) as T
  })
}

const rootStore = popupRootContext(menuPrimitive, 'Menu')

const MISSING = 'Base UI: MenuRootContext is missing. Menu parts must be placed within <Menu.Root>.'
const requireRoot = () => {
  if (!injectInstance(menuPrimitive)) throw new Error(MISSING)
}
const contexts = new WeakMap<object, MenuRootContext>()

export function useMenuRootContext(optional?: false): MenuRootContext
export function useMenuRootContext(optional: true): MenuRootContext | undefined
export function useMenuRootContext(optional?: boolean) {
  const instance = injectInstance(menuPrimitive)
  if (!instance) {
    if (optional) return undefined
    return { store: rootStore() }
  }
  let context = contexts.get(instance)
  if (!context) {
    context = {
      get store() {
        return rootStore()
      },
    }
    contexts.set(instance, context)
  }
  return context
}

// Nesting

/** Set by a submenu's root for the Root inside it. */
const KindKey: InjectionKey<'submenu' | undefined> = Symbol('MenuKind')
/** The group a part sits in, as the filter knows it (`filterGroup`). */
const GroupKey: InjectionKey<string | undefined> = Symbol('MenuFilterGroup')
/** What a submenu's trigger reads of the submenu root it sits in. */
const SubmenuKey: InjectionKey<{ group: string | undefined } | null> = Symbol('MenuSubmenu')

export interface MenuFilterProviderOptions {
  filter: FilterDropdownFilter | null | undefined
  value: string | undefined
  defaultValue: string | undefined
  autoHighlight: boolean | 'always'
  locale: Intl.LocalesArgument | undefined
}

interface MenuFilterProviderContext {
  readonly options: MenuFilterProviderOptions
  onValueChange(value: string, details: FilterDropdownChangeEventDetails): void
}

/** Non-null only directly below a provider: the root that takes it resets it. */
const FilterProviderKey: InjectionKey<MenuFilterProviderContext | null> =
  Symbol('MenuFilterProvider')

/**
 * Enables filtering for the menu or submenu it wraps. Add `Menu.Input` to the popup and place its
 * items in `Menu.List`. Wrap each searchable submenu in its own provider. Doesn't render its own
 * HTML element.
 */
export const MenuFilterProvider = /* @__PURE__ */ defineComponent({
  name: 'MenuFilterProvider',
  props: {
    filter: {
      type: null as unknown as PropType<FilterDropdownFilter | null | undefined>,
      default: undefined,
    },
    value: { type: String, default: undefined },
    defaultValue: { type: String, default: undefined },
    autoHighlight: {
      type: [Boolean, String] as PropType<boolean | 'always'>,
      default: false,
    },
    locale: { type: null as unknown as PropType<Intl.LocalesArgument>, default: undefined },
  },
  emits: {
    valueChange: (_value: string, _details: FilterDropdownChangeEventDetails) => true,
    'update:value': (_value: string) => true,
  },
  setup(props, { emit, slots }) {
    provide(FilterProviderKey, {
      get options() {
        return {
          filter: props.filter,
          value: props.value,
          defaultValue: props.defaultValue,
          autoHighlight: props.autoHighlight,
          locale: props.locale,
        }
      },
      onValueChange(value, details) {
        emit('valueChange', value, details)
        if (!details.isCanceled) emit('update:value', value)
      },
    })
    return () => slots.default?.()
  },
})

/**
 * What a Menu, ContextMenu or submenu root adds to its popup root: the menu it is nested in
 * (`renderer.parent`: a submenu's parent, a menubar), the filter of the provider directly above
 * it, and the contexts its parts read.
 */
export function rootExtra(kind: 'menu' | 'context-menu') {
  return (_props: Props, _attrs: Props, renderer: Props) => {
    const submenu = kind === 'menu' && inject(KindKey, undefined) === 'submenu'
    const parent = injectInstance(menuPrimitive)
    const menubar = inject(MenubarContextKey, undefined)
    const provider = inject(FilterProviderKey, null)
    const group = inject(GroupKey, undefined)
    const tree = useFloatingTree()
    const parentNodeId = useFloatingParentNodeId()
    if (submenu && !parent) throw new Error(MISSING)
    const inMenubar = kind === 'menu' && !submenu && menubar != null
    let link: MenuParentLink | null = null
    if (submenu) {
      // Read when the submenu's runtime is built: reading `api` wakes the parent.
      link = {
        type: 'menu',
        get runtime() {
          return parent!.api as never
        },
      }
    } else if (inMenubar) {
      link = { type: 'menubar', context: menubar, tree, parentNodeId }
    }
    renderer.parent = link
    renderer.rootId = useBaseUiId().value
    if (process.env.NODE_ENV !== 'production' && (submenu || inMenubar)) {
      const given = getCurrentInstance()?.vnode.props
      if (given && given.modal !== undefined) {
        console.warn(
          'Base UI: The `modal` prop is not supported on nested menus. It will be ignored.',
        )
      }
    }
    provide(KindKey, undefined)
    provide(GroupKey, undefined)
    provide(FilterProviderKey, null)
    provide(SubmenuKey, submenu ? { group } : null)
    return () => ({
      filter: provider ? { ...provider.options, onValueChange: provider.onValueChange } : undefined,
    })
  }
}

// Lives

const inner = (render: unknown) => (render as { props?: Props } | undefined)?.props

/** Whether the consumer's `aria-label` names the element: a render element's own prop wins. */
function named(attrs: Props, render: unknown) {
  const own = inner(render)
  return Boolean(own && Object.hasOwn(own, 'aria-label') ? own['aria-label'] : attrs['aria-label'])
}

const triggerLife: PartLife = (_instance, props, attrs) => {
  const menubar = inject(MenubarContextKey, undefined)
  const relay = useCompositeRootContext()?.relayKeyboardEvent
  const tree = useFloatingTree()
  const parentNodeId = useFloatingParentNodeId()
  const item = menubar ? useCompositeItem() : undefined
  const link = menubar ? { type: 'menubar', context: menubar, tree, parentNodeId } : undefined
  return {
    get props() {
      return {
        ...props,
        disabled: Boolean(props.disabled) || Boolean(menubar?.disabled),
        menubar: link,
        keyboardEventRelay: relay,
      }
    },
    get attrs() {
      return item ? mergeProps(item.getProps(), { role: 'menuitem' }, attrs) : attrs
    },
    ref: item?.ref,
  }
}

const popupLife: PartLife = (_instance, props, attrs) => ({
  get props() {
    return { ...props, named: named(attrs, props.render) }
  },
})

const listLife: PartLife = (_instance, props, attrs) => {
  const bounded = boundedSlot()
  return {
    get props() {
      return { ...props, named: named(attrs, props.render) }
    },
    children: (slot) => bounded(slot as never) as never,
  }
}

interface ItemIdentity {
  readonly key: string
  readonly disabled: boolean
}
const CheckboxItemKey: InjectionKey<ItemIdentity> = Symbol('MenuCheckboxItem')
const RadioItemKey: InjectionKey<ItemIdentity> = Symbol('MenuRadioItem')

/** An item: its key (its `id`, or a generated one), its group, and the text its children read as. */
const itemLife =
  (identity?: InjectionKey<ItemIdentity>): PartLife =>
  (instance, props, attrs, element) => {
    const radio = identity === RadioItemKey ? inject(MenuRadioGroupKey, undefined) : undefined
    if (identity === RadioItemKey && !radio) {
      throw new Error(
        'Base UI: MenuRadioGroupContext is missing. MenuRadioGroup parts must be placed within <Menu.RadioGroup>.',
      )
    }
    requireRoot()
    const generated = `base-ui-${useId()}`
    const group = inject(GroupKey, undefined)
    const key = () => (attrs.id as string | undefined) ?? inner(props.render)?.id ?? generated
    const disabled = () => Boolean(props.disabled) || Boolean(radio?.disabled.value)
    if (identity) {
      provide(identity, {
        get key() {
          return key()
        },
        get disabled() {
          return disabled()
        },
      })
    }
    let childrenText = ''
    let latest: ((arg: unknown) => VNode[]) | undefined
    // A filtered-out item renders nothing: its children are read from the slot itself.
    const send = () => (instance.api as MenuRuntime | null)?.itemChildrenText(key(), childrenText)
    const report = () => {
      if (element() != null) return send()
      // After the hook: Vue warns of a slot called inside one.
      void Promise.resolve().then(() => {
        try {
          childrenText = vnodeText(latest?.({ state: {} })) || vnodeText(props.render)
        } catch {
          childrenText = ''
        }
        send()
      })
    }
    onMounted(report)
    onUpdated(report)
    return {
      get props() {
        return {
          ...props,
          partKey: key(),
          filterGroup: group,
          ...(radio && { disabled: disabled(), group: radio.key }),
        }
      },
      children: (slot) => {
        latest = slot && withState(slot as never)
        return (
          slot &&
          ((arg: unknown) => {
            const nodes = withState(slot as never)(arg)
            childrenText = vnodeText(nodes)
            return nodes
          })
        )
      },
    }
  }

const submenuTriggerLife: PartLife = (instance, props, attrs, element) => {
  const submenu = inject(SubmenuKey, null)
  if (!submenu) {
    throw new Error('Base UI: <Menu.SubmenuTrigger> must be placed in <Menu.SubmenuRoot>.')
  }
  requireRoot()
  const generated = `base-ui-${useId()}`
  if (process.env.NODE_ENV !== 'production') {
    const check = () => {
      const target = element()
      const menuDisabled = Boolean((instance.state as { disabled?: boolean }).disabled)
      if (target && isElementDisabled(target as HTMLElement) && !props.disabled && !menuDisabled) {
        warn(
          'A disabled element was detected on <Menu.SubmenuTrigger>. To properly disable the trigger, use the `disabled` prop on the component instead of setting it on the rendered element.',
        )
      }
    }
    onMounted(check)
    onUpdated(check)
  }
  return {
    get props() {
      return {
        ...props,
        partKey: (attrs.id as string | undefined) ?? inner(props.render)?.id ?? generated,
        filterGroup: submenu.group,
      }
    },
  }
}

/** An item's indicator: mounted while its item is checked, and until its exit animation ends. */
const indicatorLife =
  (identity: InjectionKey<ItemIdentity>, context: string, item: string): PartLife =>
  (instance, props, _attrs, element) => {
    const parent = inject(identity, undefined)
    if (!parent) {
      throw new Error(
        `Base UI: ${context}Context is missing. ${context} parts must be placed within <Menu.${item}>.`,
      )
    }
    requireRoot()
    const id = useId()
    const checked = useSelect(instance, (state) => state.checked.has(parent.key) as boolean)
    const { mounted, transitionStatus } = useMountTransition(
      () => checked.value,
      () => (element() as HTMLElement | undefined) ?? null,
    )
    return {
      props: withProps(props, {
        partKey: () => id,
        item: () => parent.key,
        disabled: () => parent.disabled,
        keepMounted: () => Boolean(props.keepMounted) || mounted.value,
        transitionStatus: () => transitionStatus.value,
      }),
      children: (slot) => slot && withState(slot as never),
    }
  }

/** A group: its key names it for the filter, and the id of its label names it for a reader. */
const groupLife =
  (radio: boolean): PartLife =>
  (_instance, props) => {
    const key = `base-ui-${useId()}`
    const group = inject(GroupKey, undefined)
    const labelId = shallowRef<string | undefined>(undefined)
    provide(MenuGroupKey, (next) => {
      labelId.value = typeof next === 'function' ? next(labelId.value) : next
    })
    provide(GroupKey, key)
    if (radio) {
      const disabled = computed(() => Boolean(props.disabled))
      provide(MenuRadioGroupKey, { key, disabled })
    }
    return {
      get props() {
        return { ...props, partKey: key, filterGroup: group, labelId: labelId.value }
      },
    }
  }

const groupLabelLife: PartLife = (_instance, props, attrs) => {
  const id = useBaseUiId(() => props.id as string | undefined)
  const setLabelId = inject(MenuGroupKey, undefined)
  if (!setLabelId) {
    throw new Error(
      'Base UI: MenuGroupContext is missing. Menu group parts must be used within <Menu.Group> or <Menu.RadioGroup>.',
    )
  }
  // A label that leaves clears the id only while it is still the group's.
  watch(
    id,
    (next, _, onCleanup) => {
      setLabelId(next)
      onCleanup(() => setLabelId((current) => (current === next ? undefined : current)))
    },
    { immediate: true, flush: 'sync' },
  )
  return { attrs: withId(attrs, () => id.value) }
}
groupLabelLife.props = { id: String }

/** A filter part needs a menu that filters. */
const filterLife =
  (part: string): PartLife =>
  (instance) => {
    if (!instance.options.filter) throw new Error(MENU_FILTER_PART_ERROR(part))
  }

const lives = {
  trigger: triggerLife,
  popup: popupLife,
  list: listLife,
  item: itemLife(),
  linkItem: itemLife(),
  checkboxItem: itemLife(CheckboxItemKey),
  radioItem: itemLife(RadioItemKey),
  submenuTrigger: submenuTriggerLife,
  checkboxItemIndicator: indicatorLife(CheckboxItemKey, 'MenuCheckboxItem', 'CheckboxItem'),
  radioItemIndicator: indicatorLife(RadioItemKey, 'MenuRadioItem', 'RadioItem'),
  group: groupLife(false),
  radioGroup: groupLife(true),
  groupLabel: groupLabelLife,
  input: filterLife('Input'),
  clear: filterLife('Clear'),
  empty: filterLife('Empty'),
}

/** Parts that name their own missing context, as upstream's hooks do, before the root's. */
const standalone = [
  'group',
  'radioGroup',
  'groupLabel',
  'radioItem',
  'checkboxItemIndicator',
  'radioItemIndicator',
  'submenuTrigger',
  'input',
  'clear',
  'empty',
]

export const menuParts = anchoredPopupParts(
  menuPrimitive,
  menuTags,
  'Menu',
  {},
  {
    root: rootExtra('menu'),
    capability: {
      props: {},
      triggerOutside:
        'Base UI: <Menu.Trigger> must be either used within a <Menu.Root> component or provided with a handle.',
      setup: () => ({ attrs: (attrs) => attrs, after: () => [] }),
    },
    lives,
    bounded: true,
    standalone,
    hiddenPopupProps: ['initialFocus'],
  },
)

export { lives as menuLives, standalone as menuStandalone }

export const menuRootProps = {
  open: { type: Boolean, default: undefined },
  defaultOpen: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  modal: { type: Boolean, default: undefined },
  loopFocus: { type: Boolean, default: true },
  highlightItemOnHover: { type: Boolean, default: true },
  orientation: {
    type: String as PropType<'horizontal' | 'vertical'>,
    default: 'vertical',
  },
  closeParentOnEsc: { type: Boolean, default: false },
  actionsRef: { type: Object as PropType<{ current: unknown }>, default: undefined },
  handle: { type: Object as PropType<MenuHandle<any>>, default: undefined },
  triggerId: { type: String as PropType<string | null>, default: undefined },
  defaultTriggerId: { type: String as PropType<string | null>, default: null },
  onItemHighlighted: {
    type: Function as PropType<(item: HTMLElement | undefined, details: any) => void>,
    default: undefined,
  },
}

/**
 * The setup of a root that declares `Menu.Root`'s props and events (`menuRootEmits`); the rest
 * reaches the root as attributes, as upstream spreads its props on `Menu.Root`.
 */
export function rootSetup(getRoot: () => any, submenu = false) {
  return (props: Props, { attrs, emit, slots }: any) => {
    if (submenu) {
      if (!injectInstance(menuPrimitive)) throw new Error(MISSING)
      provide(KindKey, 'submenu')
    }
    return () =>
      h(
        getRoot(),
        {
          ...attrs,
          ...props,
          onOpenChange: (open: boolean, details: MenuChangeEventDetails) =>
            emit('openChange', open, details),
          'onUpdate:open': (open: boolean) => emit('update:open', open),
          onOpenChangeComplete: (open: boolean) => emit('openChangeComplete', open),
        },
        slots,
      )
  }
}

/** The setup of a part with a model: `v-model` reads the part's change callback, which it emits. */
function modelSetup(getPart: () => any, model: 'checked' | 'value') {
  const handler = `on${model.charAt(0).toUpperCase()}${model.slice(1)}Change`
  return (props: Props, { attrs, emit, slots, expose }: any) => {
    let part: any
    expose({
      get $el() {
        return part?.$el ?? null
      },
    })
    return () =>
      h(
        getPart(),
        {
          ...attrs,
          ...props,
          ref: (value: unknown) => {
            part = value
          },
          [handler]: (value: unknown, details: MenuChangeEventDetails) => {
            emit(`${model}Change`, value, details)
            if (!details.isCanceled) emit(`update:${model}`, value)
          },
        },
        slots,
      )
  }
}

export { MenuHandle, createMenuHandle }

export const MenuRoot = menuParts.Root
export const MenuTrigger = menuParts.Trigger
export const MenuPortal = menuParts.Portal
export const MenuPositioner = menuParts.Positioner
export const MenuPopup = menuParts.Popup
export const MenuArrow = menuParts.Arrow
export const MenuBackdrop = menuParts.Backdrop
export const MenuViewport = menuParts.Viewport
export const MenuList = menuParts.List
export const MenuGroup = menuParts.Group
export const MenuGroupLabel = menuParts.GroupLabel
export const MenuItem = menuParts.Item
export const MenuLinkItem = menuParts.LinkItem
export const MenuCheckboxItem = /* @__PURE__ */ defineComponent({
  name: 'MenuCheckboxItem',
  inheritAttrs: false,
  props: {
    label: { type: String, default: undefined },
    checked: { type: Boolean, default: undefined },
    defaultChecked: { type: Boolean, default: undefined },
    closeOnClick: { type: Boolean, default: undefined },
    nativeButton: { type: Boolean, default: undefined },
    disabled: { type: Boolean, default: undefined },
    render: { type: [Object, Function] as PropType<RenderProp<any>>, default: undefined },
  },
  emits: {
    'update:checked': (_checked: boolean) => true,
    checkedChange: (_checked: boolean, _details: MenuChangeEventDetails) => true,
  },
  setup: modelSetup(() => menuParts.CheckboxItem, 'checked'),
})
export const MenuCheckboxItemIndicator = menuParts.CheckboxItemIndicator
const MenuRadioGroupComponent = /* @__PURE__ */ defineComponent({
  name: 'MenuRadioGroup',
  inheritAttrs: false,
  props: {
    value: { type: null as unknown as PropType<unknown>, default: undefined },
    defaultValue: { type: null as unknown as PropType<unknown>, default: undefined },
    disabled: { type: Boolean, default: undefined },
    render: { type: [Object, Function] as PropType<RenderProp<any>>, default: undefined },
  },
  emits: {
    'update:value': (_value: unknown) => true,
    valueChange: (_value: unknown, _details: MenuChangeEventDetails) => true,
  },
  setup: modelSetup(() => menuParts.RadioGroup, 'value'),
})

type MenuRadioGroupProps<Value> = Omit<
  InstanceType<typeof MenuRadioGroupComponent>['$props'],
  'value' | 'defaultValue' | 'onUpdate:value' | 'onValueChange'
> & {
  value?: Value | undefined
  defaultValue?: Value | undefined
  'onUpdate:value'?: ((value: Value) => void) | undefined
  onValueChange?: ((value: Value, eventDetails: MenuChangeEventDetails) => void) | undefined
}

/** Generic in the type of its items' values, taken from `value` or `defaultValue`. */
export const MenuRadioGroup = MenuRadioGroupComponent as unknown as new <Value = unknown>(
  props: MenuRadioGroupProps<Value>,
) => {
  $props: MenuRadioGroupProps<Value>
  $slots: InstanceType<typeof MenuRadioGroupComponent>['$slots']
}
export const MenuRadioItem = menuParts.RadioItem
export const MenuRadioItemIndicator = menuParts.RadioItemIndicator
export const MenuSubmenuTrigger = menuParts.SubmenuTrigger
export const MenuInput = menuParts.Input
export const MenuEmpty = menuParts.Empty
export const MenuClear = menuParts.Clear

/** Groups all parts of a submenu. Doesn't render its own HTML element. */
const {
  handle: _submenuHandle,
  triggerId: _submenuTriggerId,
  defaultTriggerId: _submenuDefaultTriggerId,
  modal: _submenuModal,
  ...submenuRootProps
} = menuRootProps
export const MenuSubmenuRoot = /* @__PURE__ */ defineComponent({
  name: 'MenuSubmenuRoot',
  inheritAttrs: false,
  props: submenuRootProps,
  emits: {
    'update:open': (_open: boolean) => true,
    openChange: (_open: boolean, _details: MenuChangeEventDetails) => true,
    openChangeComplete: (_open: boolean) => true,
  },
  setup: rootSetup(() => menuParts.Root, true),
})

/** A separator element accessible to screen readers. Renders a `<div>` element. */
export const MenuSeparator = Separator

export const Menu = {
  Root: MenuRoot,
  Trigger: MenuTrigger,
  Portal: MenuPortal,
  Positioner: MenuPositioner,
  Popup: MenuPopup,
  Arrow: MenuArrow,
  Backdrop: MenuBackdrop,
  Viewport: MenuViewport,
  List: MenuList,
  Group: MenuGroup,
  GroupLabel: MenuGroupLabel,
  Item: MenuItem,
  LinkItem: MenuLinkItem,
  CheckboxItem: MenuCheckboxItem,
  CheckboxItemIndicator: MenuCheckboxItemIndicator,
  RadioGroup: MenuRadioGroup,
  RadioItem: MenuRadioItem,
  RadioItemIndicator: MenuRadioItemIndicator,
  SubmenuRoot: MenuSubmenuRoot,
  SubmenuTrigger: MenuSubmenuTrigger,
  FilterProvider: MenuFilterProvider,
  Input: MenuInput,
  Empty: MenuEmpty,
  Clear: MenuClear,
  Separator: MenuSeparator,
  Handle: MenuHandle,
  createHandle: createMenuHandle,
  /** Locale-aware `contains`, `startsWith` and `endsWith` matchers for a filter's `filter` prop. */
  useFilter: getFilter,
}
