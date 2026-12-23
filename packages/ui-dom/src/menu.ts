import { platform } from '@hamur/ui-utils/platform'
import { REASONS } from '@hamur/ui-core'
import { contains } from '@hamur/ui-utils/shadowDom'
import { definePrimitive, defineOptions, keyed, opt, ref } from '@hamur/ui-core/primitive/index'
import type { ResolvedOptions, StateView } from '@hamur/ui-core/primitive/index'
import { listboxRoot } from './listbox-engine'
import type { ListboxRootApi } from './listbox-engine'
import { createContextMenuRuntime } from './popups/contextMenu'
import { createMenuRuntime } from './popups/menuRuntime'
import type { MenuFilterOptions, MenuKind, MenuRenderer, MenuRuntime } from './popups/menuRuntime'
import { retainedRuntime } from './popups/popupRuntime'
import { AnchoredHandle } from './popups/anchoredHandle'
import {
  on,
  openAttrs,
  placedAttrs,
  popupPrimitiveAsleep,
  popupRuntimeState,
  positionerProps,
  starting,
  transitionAttrs,
} from './popups/popupSlots'
import type { PartChild, PartTree } from '@hamur/ui-core/primitive/index'

export type {
  MenuFilterOptions,
  MenuKind,
  MenuParentLink,
  MenuRenderer,
  MenuRuntime,
} from './popups/menuRuntime'
const value = <T>() => /* @__PURE__ */ opt.value<T>()

const menuOptions = /* @__PURE__ */ defineOptions({
  open: value<boolean | undefined>(),
  defaultOpen: /* @__PURE__ */ opt.boolean({ default: false }),
  onOpenChange: /* @__PURE__ */ opt.callback<(open: boolean, details: any) => void>(),
  onOpenChangeComplete: /* @__PURE__ */ opt.callback<(open: boolean) => void>(),
  onItemHighlighted:
    /* @__PURE__ */ opt.callback<(item: HTMLElement | undefined, details: any) => void>(),
  actionsRef: value<{ current: unknown } | undefined>(),
  disabled: /* @__PURE__ */ opt.boolean({ default: false }),
  modal: /* @__PURE__ */ opt.boolean({ default: true }),
  loopFocus: /* @__PURE__ */ opt.boolean({ default: true }),
  orientation: /* @__PURE__ */ opt.enum(['horizontal', 'vertical'], {
    default: 'vertical',
  }),
  closeParentOnEsc: /* @__PURE__ */ opt.boolean({ default: false }),
  highlightItemOnHover: /* @__PURE__ */ opt.boolean({
    default: true,
  }),
  triggerId: /* @__PURE__ */ opt.id({ nullable: true }),
  defaultTriggerId: /* @__PURE__ */ opt.id({ nullable: true }),
  handle: value<MenuHandle<any> | undefined>(),
  /**
   * Makes the menu filterable (`Menu.FilterProvider`): a query typed in the `input` part hides
   * the items that do not match, and the list is navigated with `aria-activedescendant` while the
   * input keeps focus.
   */
  filter: value<MenuFilterOptions | undefined>(),
  /**
   * What the renderer gives the popup layer (`flushSync`, the direction) and, for a submenu, the
   * runtime of the menu it is nested in (`parent`).
   */
  renderer: value<MenuRenderer | undefined>(),
})

type Options = ResolvedOptions<typeof menuOptions>

export const menuState = (options: Options) => ({
  ...popupRuntimeState(Boolean(options.open ?? options.defaultOpen), options),
  /** The root's `disabled`, or the Menubar's. */
  // The Menubar's only for a menu open from the start, whose runtime mirrors it at once: a closed
  // menu's kernel would keep it after the Menubar is enabled again.
  disabled:
    Boolean(options.disabled) ||
    (Boolean(options.open ?? options.defaultOpen) &&
      options.renderer?.parent?.type === 'menubar' &&
      Boolean(options.renderer.parent.context.disabled)),
  // The id the runtime takes too, so that the server HTML of an in-place Popup names it.
  rootId:
    options.renderer?.parent?.type === 'menubar'
      ? (options.renderer.parent.context.rootId as string | undefined)
      : options.renderer?.rootId,
  /** Whether the root's mounting commit ran. */
  hydrated: false,
  /** The trigger's id the popup is labelled by. */
  labelledBy: undefined as string | undefined,
  /** Whether a modal menu renders the internal backdrop. */
  backdrop: false,
  /** Whether a submenu's trigger is the highlighted item of the parent menu. */
  triggerHighlighted: false,
  /** Whether the parent's input holds focus: WebKit's `aria-selected` on the submenu trigger. */
  parentInputFocused: false,
  /** Whether the hover intent blocks pointer events outside this open popup. */
  hoverBlocked: false,
  /** The keys of the checked checkbox and radio items, read per item as `.has(key)`. */
  checked: keyed<unknown>(undefined),
  /** Bumped when a ContextMenu moves its anchor to the pointer. */
  anchorKey: 0,
  /** Whether a touch or pen press on a ContextMenu's area has not lasted long enough yet. */
  pressing: false,
  nested: false,
  /** Whether the keyboard opened the menu (list navigation, or Enter or Space on the trigger). */
  keyboardOpened: false,
  /** Whether the menu filters (`filter` is set): the input holds focus, the list is virtual. */
  filterable: Boolean(options.filter),
  /** The query the parts show: the value, or the one held while the popup closes. */
  filterValue: options.filter?.value ?? options.filter?.defaultValue ?? '',
  /** The input's text: the query, or the text of a composition in progress. */
  inputValue: options.filter?.value ?? options.filter?.defaultValue ?? '',
  /** The keys of the items the query filtered out, read per item as `.has(key)`. */
  hidden: keyed<unknown>(undefined),
  /** The keys of the groups whose items the query all filtered out. */
  hiddenGroups: keyed<unknown>(undefined),
  /** Whether a filterable menu has no matching item. */
  empty: false,
  /** The id of the highlighted item, which the input names as its active descendant. */
  highlightedId: undefined as string | undefined,
  inputFocused: false,
  /** Whether the input shows its focus ring (cleared when the keyboard highlights an item). */
  inputHighlighted: false,
  /** Whether a `list` part holds the `menu` role in place of the popup. */
  listPresent: false,
  /** A submenu whose trigger the parent's query filtered out. */
  triggerHidden: false,
  /** A submenu whose parent is filterable: its trigger stays out of the tab order. */
  parentFilterable: false,
})

type View = StateView<ReturnType<typeof menuState>> & {
  readonly highlighted: { is(key: unknown): boolean }
}
type Api = MenuRuntime & ListboxRootApi

const owns = (state: View, key: unknown) => state.activeTrigger.is(key) && state.open
const runtimeOf = (api: unknown) => api as MenuRuntime

const disabledOf = (state: View, props: { disabled?: boolean }) =>
  Boolean(props.disabled) || state.disabled
const itemProps = (closeOnClick: boolean) => ({
  key: /* @__PURE__ */ opt.id({ internal: true }),
  filterGroup: filterGroup(),
  label: /* @__PURE__ */ opt.string(),
  disabled: /* @__PURE__ */ opt.boolean({ default: false }),
  closeOnClick: /* @__PURE__ */ opt.boolean({ default: closeOnClick }),
  nativeButton: /* @__PURE__ */ opt.boolean({ default: false }),
})
type ItemProps = { key: string; disabled: boolean; nativeButton: boolean }

const ariaSelected = (state: View, props: ItemProps) =>
  platform.engine.webkit && state.inputFocused && state.highlighted.is(props.key)
    ? 'true'
    : undefined
const itemTabIndex = (state: View, _: Options, props: ItemProps) =>
  state.open && !state.filterable && state.highlighted.is(props.key) ? '0' : '-1'
/** The trigger's `aria-controls`: the `list` part that holds the menu role, else the popup. */
const controlsRef = <Pr>(when: (state: View, options: Options, props: Pr) => boolean) => {
  const entry = ref('popup', undefined, when)
  return {
    ...entry,
    '~eval': (
      out: Record<string, unknown>,
      name: string,
      _entry: unknown,
      owner: { ids?: { resolve(target: string, key: unknown, tracker: unknown): unknown } },
      state: View,
      options: Options,
      props: Pr,
      tracker: unknown,
    ) => {
      if (!when(state, options, props)) {
        out[name] = undefined
        return
      }
      out[name] =
        (state.listPresent && !state.filterable
          ? owner.ids!.resolve('list', undefined, tracker)
          : undefined) ?? owner.ids!.resolve('popup', undefined, tracker)
    },
  } as typeof entry
}
/**
 * Whether the query keeps the item. Items take `instant`: upstream unmounts a filtered item with no
 * enter or exit styles.
 */
const shown = (state: View, _: Options, props: { key: string }) => !state.hidden.has(props.key)
const groupHidden = (state: View, _: Options, props: { key: string }) =>
  on(state.hiddenGroups.has(props.key))
const filterGroup = () => /* @__PURE__ */ opt.id({ internal: true })

const itemAttrs = (role: string) => ({
  id: (_: View, __: Options, props: ItemProps) => props.key,
  role,
  tabindex: itemTabIndex,
  'aria-selected': (state: View, _: Options, props: ItemProps) => ariaSelected(state, props),
  'data-highlighted': (state: View, _: Options, props: ItemProps) =>
    on(state.highlighted.is(props.key)),
  'data-disabled': (state: View, _: Options, props: ItemProps) => on(disabledOf(state, props)),
  'aria-disabled': (state: View, _: Options, props: ItemProps) =>
    disabledOf(state, props) ? 'true' : undefined,
  type: (_: View, __: Options, props: ItemProps) => (props.nativeButton ? 'button' : undefined),
})
const checkedAttrs = {
  'aria-checked': (state: View, _: Options, props: ItemProps) =>
    String(state.checked.has(props.key)),
  'data-checked': (state: View, _: Options, props: ItemProps) => on(state.checked.has(props.key)),
  'data-unchecked': (state: View, _: Options, props: ItemProps) =>
    on(!state.checked.has(props.key)),
}
const itemOn = () => ({
  mousedown: (event: MouseEvent, part: { api: unknown; el: Element; props: any }) =>
    runtimeOf(part.api).itemEvent('mousedown', event, part.el as HTMLElement, part.props),
  focus: (event: FocusEvent, part: { api: unknown; el: Element; props: any }) =>
    runtimeOf(part.api).itemEvent('focus', event, part.el as HTMLElement, part.props),
  mousemove: (event: MouseEvent, part: { api: unknown; el: Element; props: any }) =>
    runtimeOf(part.api).itemEvent('mousemove', event, part.el as HTMLElement, part.props),
  keyup: (event: KeyboardEvent, part: { api: unknown; el: Element; props: any }) =>
    runtimeOf(part.api).itemEvent('keyup', event, part.el as HTMLElement, part.props),
  // React's `onPointerLeave` is made of `pointerout`: a leave is a `pointerout` to outside.
  pointerout: (event: PointerEvent, part: { api: unknown; el: Element; props: any }) =>
    contains(part.el, event.relatedTarget as Element | null)
      ? undefined
      : runtimeOf(part.api).itemEvent('pointerleave', event, part.el as HTMLElement, part.props),
  mouseup: (event: MouseEvent, part: { api: unknown; el: Element; props: any }) =>
    runtimeOf(part.api).itemEvent('mouseup', event, part.el as HTMLElement, part.props),
})
const indicatorProps = {
  item: /* @__PURE__ */ opt.id({ internal: true }),
  keepMounted: /* @__PURE__ */ opt.boolean({ default: false }),
  /** The item's own `disabled` (the renderer fills it). */
  disabled: /* @__PURE__ */ opt.boolean({ internal: true }),
  /** The indicator's enter or exit (the renderer fills it and keeps it mounted meanwhile). */
  transitionStatus: /* @__PURE__ */ opt.value<'starting' | 'ending' | 'idle' | undefined>({
    internal: true,
  }),
}
type IndicatorProps = {
  item: string
  keepMounted: boolean
  disabled: boolean
  transitionStatus?: string
}
const indicator = {
  props: indicatorProps,
  attrs: {
    'aria-hidden': 'true',
    'data-checked': (state: View, _: Options, props: IndicatorProps) =>
      on(state.checked.has(props.item)),
    'data-unchecked': (state: View, _: Options, props: IndicatorProps) =>
      on(!state.checked.has(props.item)),
    'data-highlighted': (state: View, _: Options, props: IndicatorProps) =>
      on(state.highlighted.is(props.item)),
    'data-disabled': (state: View, _: Options, props: IndicatorProps) =>
      on(props.disabled || state.disabled),
    'data-starting-style': (_: View, __: Options, props: IndicatorProps) =>
      on(props.transitionStatus === 'starting'),
    'data-ending-style': (_: View, __: Options, props: IndicatorProps) =>
      on(props.transitionStatus === 'ending'),
  },
  present: (state: View, _: Options, props: IndicatorProps) =>
    props.keepMounted || state.checked.has(props.item),
  state: (state: View, _: Options, props: IndicatorProps) => ({
    checked: state.checked.has(props.item),
    disabled: props.disabled || state.disabled,
    highlighted: state.highlighted.is(props.item),
    transitionStatus: props.transitionStatus,
  }),
}

const triggerButtonAttrs = {
  type: (_: View, __: Options, props: ItemProps) => (props.nativeButton ? 'button' : undefined),
  role: (_: View, __: Options, props: ItemProps) => (props.nativeButton ? undefined : 'button'),
  tabindex: (state: View, _: Options, props: ItemProps & { keyboardEventRelay?: unknown }) =>
    props.keyboardEventRelay !== undefined
      ? undefined
      : !props.nativeButton && disabledOf(state, props)
        ? '-1'
        : '0',
  disabled: (state: View, _: Options, props: ItemProps) =>
    on(props.nativeButton && disabledOf(state, props)),
  'aria-disabled': (state: View, _: Options, props: ItemProps) =>
    !props.nativeButton && disabledOf(state, props) ? 'true' : undefined,
}

const triggerEvents = [
  'pointerdown',
  'pointerenter',
  'mouseenter',
  'mouseleave',
  'mousemove',
  'mousedown',
  'keydown',
] as const
const contextTriggerEvents = ['contextmenu', 'pointerdown'] as const

function eventsOf(
  types: readonly string[],
  handle: (runtime: MenuRuntime, type: string, event: Event, el: HTMLElement, props: any) => void,
) {
  const map: Record<string, (event: Event, part: any) => void> = {}
  for (const type of types) {
    map[type] = (event, part) =>
      handle(runtimeOf(part.api), type, event, part.el as HTMLElement, part.props)
  }
  return map
}

function menuSlots(slot: any, kind: MenuKind) {
  return {
    trigger:
      kind === 'menu'
        ? slot({
            props: {
              key: /* @__PURE__ */ opt.id(),
              disabled: /* @__PURE__ */ opt.boolean({ default: false }),
              nativeButton: /* @__PURE__ */ opt.boolean({
                default: true,
              }),
              openOnHover: /* @__PURE__ */ opt.value<boolean | undefined>({ bare: true }),
              delay: /* @__PURE__ */ opt.number({ default: 100 }),
              closeDelay: /* @__PURE__ */ opt.number({ default: 0 }),
              payload: /* @__PURE__ */ opt.value(),
              handle: /* @__PURE__ */ opt.value(),
              menubar: /* @__PURE__ */ opt.value({ internal: true }),
              keyboardEventRelay: /* @__PURE__ */ opt.value({ internal: true }),
            },
            attrs: {
              id: (_: View, __: Options, props: { key: string }) => props.key,
              'aria-haspopup': (state: View) => (state.filterable ? 'dialog' : 'menu'),
              'aria-expanded': (state: View, _: Options, props: { key: string }) =>
                String(owns(state, props.key)),
              'aria-controls': /* @__PURE__ */ controlsRef(
                (state: View, _: Options, props: { key: string }) => owns(state, props.key),
              ),
              'data-popup-open': (state: View, _: Options, props: { key: string }) =>
                on(owns(state, props.key)),
              'data-pressed': (state: View, _: Options, props: { key: string }) =>
                on(owns(state, props.key) && state.reason === REASONS.triggerPress),
              'data-disabled': (state: View, _: Options, props: ItemProps) =>
                on(disabledOf(state, props)),
              ...triggerButtonAttrs,
            },
            on: eventsOf([...triggerEvents, 'focus', 'blur'], (runtime, type, event, el, props) =>
              runtime.triggerEvent(type, event, el, props),
            ),
            press: (part: any, event: Event) =>
              runtimeOf(part.api).triggerEvent('click', event, part.el, part.props),
            bind: (el: Element, part: any) =>
              runtimeOf(part.api).bindTrigger(el as HTMLElement, part),
            state: (state: View, _: Options, props: ItemProps & { key: string }) => ({
              disabled: disabledOf(state, props),
              open: owns(state, props.key),
            }),
          })
        : slot({
            attrs: {
              'data-popup-open': (state: View) => on(state.open),
              'data-pressing': (state: View) => on(state.pressing),
              style: '-webkit-touch-callout: none;',
            },
            on: eventsOf(contextTriggerEvents, (runtime, type, event, el, props) =>
              runtime.triggerEvent(type, event, el, props),
            ),
            bind: (el: Element, part: any) =>
              runtimeOf(part.api).bindTrigger(el as HTMLElement, part),
            state: (state: View) => ({ open: state.open }),
          }),
    portal: slot({
      props: {
        keepMounted: /* @__PURE__ */ opt.boolean({ default: false }),
        container: /* @__PURE__ */ opt.value(),
      },
      attrs: { 'data-base-ui-portal': '' },
      present: (state: View, _: Options, props: { keepMounted: boolean }) =>
        state.mounted || props.keepMounted,
      bind: (el: Element, part: any) => runtimeOf(part.api).bindPortal(el as HTMLElement, part),
    }),
    positioner: slot({
      props: /* @__PURE__ */ positionerProps(),
      attrs: {
        role: 'presentation',
        hidden: (state: View) => on(!state.mounted),
        style: (state: View) =>
          `${state.positionerStyle}${state.open ? (state.hoverBlocked ? 'pointer-events: auto;' : '') : 'pointer-events: none;'}${starting(state)}`,
        ...openAttrs,
        'data-anchor-hidden': (state: View) => on(state.anchorHidden),
        ...placedAttrs,
        'data-nested': (state: View) => on(state.nested),
        'data-instant': (state: View) => state.instant,
      },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindPositioner(el as HTMLElement, part),
      state: (state: View) => ({
        open: state.open,
        side: state.side,
        align: state.align,
        anchorHidden: state.anchorHidden,
        nested: state.nested,
        instant: state.instant,
      }),
    }),
    popup: slot({
      props: {
        finalFocus: /* @__PURE__ */ opt.value(),
        initialFocus: /* @__PURE__ */ opt.value(),
        named: /* @__PURE__ */ opt.boolean({ default: false, internal: true }),
      },
      attrs: {
        // A filterable popup is a dialog holding the input; a `list` part takes the menu role.
        role: (state: View) =>
          state.filterable ? 'dialog' : state.listPresent ? 'presentation' : 'menu',
        tabindex: '-1',
        'data-base-ui-focusable': '',
        'aria-orientation': (state: View, options: Options) =>
          options.orientation === 'horizontal' && !state.filterable && !state.listPresent
            ? 'horizontal'
            : undefined,
        // An `aria-label` of the consumer's names the popup instead (`named`).
        'aria-labelledby': (state: View, _: Options, props: { named: boolean }) =>
          props.named || (state.listPresent && !state.filterable) ? undefined : state.labelledBy,
        'data-rootownerid': (state: View) => state.rootId,
        style: starting,
        ...openAttrs,
        ...transitionAttrs,
        ...placedAttrs,
        'data-nested': (state: View) => on(state.nested),
        'data-instant': (state: View) => state.instant,
      },
      on: {
        keydown: (event: Event, part: any) => runtimeOf(part.api).popupEvent('keydown', event),
        pointerdown: (event: Event, part: any) =>
          runtimeOf(part.api).popupEvent('pointerdown', event),
        mousedown: (event: Event, part: any) => runtimeOf(part.api).popupEvent('mousedown', event),
        mousemove: (event: Event, part: any) => runtimeOf(part.api).popupEvent('mousemove', event),
        click: (event: Event, part: any) => runtimeOf(part.api).popupEvent('click', event),
        pointerover: (event: Event, part: any) =>
          runtimeOf(part.api).popupEvent('pointerover', event),
        pointermove: (event: Event, part: any) =>
          runtimeOf(part.api).popupEvent('pointermove', event),
        mouseover: (event: Event, part: any) => runtimeOf(part.api).popupEvent('mouseover', event),
        focusin: (event: Event, part: any) => runtimeOf(part.api).popupEvent('focusin', event),
      },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindPopup(el as HTMLElement, part),
      state: (state: View) => ({
        open: state.open,
        side: state.side,
        align: state.align,
        transitionStatus: state.transitionStatus,
        nested: state.nested,
        instant: state.instant,
      }),
    }),
    arrow: slot({
      attrs: {
        'aria-hidden': 'true',
        style: (state: View) => state.arrowStyle,
        ...openAttrs,
        ...placedAttrs,
        'data-uncentered': (state: View) => on(state.arrowUncentered),
      },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindArrow(el, part),
      state: (state: View) => ({
        open: state.open,
        side: state.side,
        align: state.align,
        uncentered: state.arrowUncentered,
      }),
    }),
    backdrop: slot({
      attrs: {
        role: 'presentation',
        hidden: (state: View) => on(!state.mounted),
        style: (state: View) =>
          `${state.reason === REASONS.triggerHover ? 'pointer-events: none;' : ''}` +
          'user-select: none;-webkit-user-select: none;',
        ...openAttrs,
        ...transitionAttrs,
      },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindBackdrop(el as HTMLElement),
      state: (state: View) => ({ open: state.open, transitionStatus: state.transitionStatus }),
    }),
    viewport: slot({
      attrs: {
        'data-activation-direction': (state: View) => state.activationDirection,
        'data-transitioning': (state: View) => on(state.transitioning),
        'data-instant': (state: View) => state.instant,
      },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindViewport(el as HTMLElement, part),
      state: (state: View) => ({
        activationDirection: state.activationDirection,
        transitioning: state.transitioning,
        instant: state.instant,
      }),
    }),
    item: slot({
      props: itemProps(true),
      attrs: itemAttrs('menuitem'),
      on: itemOn(),
      present: shown,
      instant: true,
      press: (part: any, event: Event) => runtimeOf(part.api).itemPress('item', part.props, event),
      bind: (el: Element, part: any) =>
        runtimeOf(part.api).bindItem(el as HTMLElement, part, 'item'),
      state: (state: View, _: Options, props: ItemProps) => ({
        disabled: disabledOf(state, props),
        highlighted: state.highlighted.is(props.key),
      }),
    }),
    linkItem: slot({
      props: {
        key: /* @__PURE__ */ opt.id({ internal: true }),
        filterGroup: filterGroup(),
        label: /* @__PURE__ */ opt.string(),
        closeOnClick: /* @__PURE__ */ opt.boolean({ default: false }),
      },
      present: shown,
      instant: true,
      attrs: {
        id: (_: View, __: Options, props: ItemProps) => props.key,
        role: 'menuitem',
        tabindex: itemTabIndex,
        'aria-selected': (state: View, _: Options, props: ItemProps) => ariaSelected(state, props),
        'data-highlighted': (state: View, _: Options, props: ItemProps) =>
          on(state.highlighted.is(props.key)),
      },
      on: itemOn(),
      press: (part: any, event: Event) => runtimeOf(part.api).itemPress('link', part.props, event),
      bind: (el: Element, part: any) =>
        runtimeOf(part.api).bindItem(el as HTMLElement, part, 'link'),
      state: (state: View, _: Options, props: ItemProps) => ({
        highlighted: state.highlighted.is(props.key),
      }),
    }),
    checkboxItem: slot({
      props: {
        ...itemProps(false),
        checked: /* @__PURE__ */ opt.value<boolean | undefined>({ controlled: true }),
        defaultChecked: /* @__PURE__ */ opt.boolean({
          default: false,
        }),
        onCheckedChange: /* @__PURE__ */ opt.callback<(checked: boolean, details: any) => void>(),
      },
      attrs: { ...itemAttrs('menuitemcheckbox'), ...checkedAttrs },
      present: shown,
      instant: true,
      on: itemOn(),
      press: (part: any, event: Event) =>
        runtimeOf(part.api).itemPress('checkbox', part.props, event),
      bind: (el: Element, part: any) => runtimeOf(part.api).bindCheckbox(el as HTMLElement, part),
      state: (state: View, _: Options, props: ItemProps) => ({
        disabled: disabledOf(state, props),
        highlighted: state.highlighted.is(props.key),
        checked: state.checked.has(props.key),
      }),
    }),
    checkboxItemIndicator: slot(indicator),
    radioGroup: slot({
      props: {
        key: /* @__PURE__ */ opt.id({ internal: true }),
        filterGroup: filterGroup(),
        value: /* @__PURE__ */ opt.value({ controlled: true }),
        defaultValue: /* @__PURE__ */ opt.value(),
        onValueChange: /* @__PURE__ */ opt.callback<(value: unknown, details: any) => void>(),
        disabled: /* @__PURE__ */ opt.boolean({ default: false }),
        labelId: /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        role: 'group',
        'aria-labelledby': (_: View, __: Options, props: { labelId?: string }) => props.labelId,
        'aria-disabled': (_: View, __: Options, props: { disabled: boolean }) =>
          props.disabled ? 'true' : undefined,
        'data-disabled': (_: View, __: Options, props: { disabled: boolean }) => on(props.disabled),
        hidden: groupHidden,
      },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindRadioGroup(el, part),
      state: (_: View, __: Options, props: { disabled: boolean }) => ({ disabled: props.disabled }),
    }),
    radioItem: slot({
      props: {
        ...itemProps(false),
        value: /* @__PURE__ */ opt.value(),
        group: /* @__PURE__ */ opt.id({ internal: true }),
      },
      attrs: { ...itemAttrs('menuitemradio'), ...checkedAttrs },
      present: shown,
      instant: true,
      on: itemOn(),
      press: (part: any, event: Event) => runtimeOf(part.api).itemPress('radio', part.props, event),
      bind: (el: Element, part: any) => runtimeOf(part.api).bindRadio(el as HTMLElement, part),
      state: (state: View, _: Options, props: ItemProps) => ({
        disabled: disabledOf(state, props),
        highlighted: state.highlighted.is(props.key),
        checked: state.checked.has(props.key),
      }),
    }),
    radioItemIndicator: slot(indicator),
    group: slot({
      props: {
        key: /* @__PURE__ */ opt.id({ internal: true }),
        filterGroup: filterGroup(),
        labelId: /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        role: 'group',
        'aria-labelledby': (_: View, __: Options, props: { labelId?: string }) => props.labelId,
        hidden: groupHidden,
      },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindGroup(el, part),
    }),
    groupLabel: slot({ attrs: { role: 'presentation', 'aria-hidden': 'true' } }),
    list: slot({
      props: { named: /* @__PURE__ */ opt.boolean({ default: false, internal: true }) },
      attrs: {
        role: 'menu',
        tabindex: '-1',
        'aria-orientation': (_: View, options: Options) =>
          options.orientation === 'horizontal' ? 'horizontal' : undefined,
        'aria-labelledby': (state: View, _: Options, props: { named: boolean }) =>
          props.named ? undefined : state.labelledBy,
      },
      on: {
        keydown: (event: KeyboardEvent, part: any) =>
          runtimeOf(part.api).listEvent('keydown', event),
        focus: (event: FocusEvent, part: any) => runtimeOf(part.api).listEvent('focus', event),
        pointermove: (event: PointerEvent, part: any) =>
          runtimeOf(part.api).listEvent('pointermove', event),
        pointerdown: (event: PointerEvent, part: any) =>
          runtimeOf(part.api).listEvent('pointerdown', event),
      },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindList(el as HTMLElement),
    }),
    input: slot({
      props: { disabled: /* @__PURE__ */ opt.boolean({ default: false }) },
      attrs: {
        type: 'text',
        disabled: (state: View, _: Options, props: { disabled: boolean }) =>
          on(state.disabled || props.disabled),
        'aria-activedescendant': (state: View) => state.highlightedId,
        role: 'searchbox',
        inputmode: 'search',
        autocomplete: 'off',
        spellcheck: 'false',
        autocorrect: 'off',
        autocapitalize: 'none',
        'aria-controls': /* @__PURE__ */ ref('list', undefined, (state: View) => state.listPresent),
        value: (state: View) => state.inputValue,
        'data-highlighted': (state: View) => on(state.inputHighlighted),
      },
      on: eventsOf(
        [
          'keydown',
          'input',
          'compositionstart',
          'compositionend',
          'pointerdown',
          'mouseenter',
          'focus',
          'blur',
        ],
        (runtime, type, event) => runtime.inputEvent(type, event),
      ),
      bind: (el: Element, part: any) => runtimeOf(part.api).bindInput(el as HTMLInputElement),
      state: (state: View) => ({ highlighted: state.inputHighlighted }),
    }),
    clear: slot({
      props: {
        disabled: /* @__PURE__ */ opt.boolean({ default: false }),
        nativeButton: /* @__PURE__ */ opt.boolean({ default: true }),
      },
      present: (state: View) => state.filterValue !== '',
      attrs: {
        tabindex: '-1',
        'aria-hidden': 'true',
        type: (_: View, __: Options, props: { nativeButton: boolean }) =>
          props.nativeButton ? 'button' : undefined,
        disabled: (state: View, _: Options, props: { disabled: boolean; nativeButton: boolean }) =>
          on(props.nativeButton && (state.disabled || props.disabled)),
        'data-disabled': (state: View, _: Options, props: { disabled: boolean }) =>
          on(state.disabled || props.disabled),
      },
      on: {
        mousedown: (event: MouseEvent) => event.preventDefault(),
      },
      press: (part: any, event: Event) => runtimeOf(part.api).clearPress(part.props, event),
      state: (state: View, _: Options, props: { disabled: boolean }) => ({
        disabled: state.disabled || props.disabled,
      }),
    }),
    empty: slot({
      present: (state: View) => state.empty,
      attrs: { role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindEmpty(el as HTMLElement),
    }),
    submenuTrigger: slot({
      props: {
        key: /* @__PURE__ */ opt.id(),
        filterGroup: filterGroup(),
        label: /* @__PURE__ */ opt.string(),
        disabled: /* @__PURE__ */ opt.boolean({ default: false }),
        nativeButton: /* @__PURE__ */ opt.boolean({
          default: false,
        }),
        openOnHover: /* @__PURE__ */ opt.boolean({ default: true }),
        delay: /* @__PURE__ */ opt.number({ default: 100 }),
        closeDelay: /* @__PURE__ */ opt.number({ default: 0 }),
      },
      attrs: {
        id: (_: View, __: Options, props: { key: string }) => props.key,
        role: 'menuitem',
        'aria-haspopup': (state: View) => (state.filterable ? 'dialog' : 'menu'),
        // VoiceOver announces the expanded state change instead of the item focus moves to.
        'aria-expanded': (state: View) =>
          state.open && state.keyboardOpened && platform.screenReader.voiceOver
            ? undefined
            : String(state.open),
        'aria-controls': /* @__PURE__ */ ref('popup', undefined, (state: View) => state.open),
        tabindex: (state: View) =>
          !state.parentFilterable && (state.triggerHighlighted || state.open) ? '0' : '-1',
        'data-popup-open': (state: View) => on(state.open),
        'data-highlighted': (state: View) => on(state.triggerHighlighted),
        'aria-selected': (state: View) =>
          platform.engine.webkit && state.parentInputFocused && state.triggerHighlighted
            ? 'true'
            : undefined,
        'data-disabled': (state: View, _: Options, props: ItemProps) =>
          on(disabledOf(state, props)),
        'aria-disabled': (state: View, _: Options, props: ItemProps) =>
          disabledOf(state, props) ? 'true' : undefined,
        type: (_: View, __: Options, props: ItemProps) =>
          props.nativeButton ? 'button' : undefined,
      },
      // Filtered out of the parent's list, it stays while its submenu is mounted.
      present: (state: View) => !state.triggerHidden || state.mounted,
      instant: true,
      on: eventsOf(
        ['focus', 'pointerout', 'mouseout', 'keyup', ...triggerEvents],
        (runtime, type, event, el, props) => {
          if (type !== 'pointerout' && type !== 'mouseout') {
            return runtime.submenuTriggerEvent(type, event, el, props)
          }
          if (contains(el, (event as MouseEvent).relatedTarget as Element | null)) return
          // A fast sweep can drop `mouseleave`; the bubbling `mouseout` still ends the hover.
          runtime.submenuTriggerEvent(
            type === 'pointerout' ? 'pointerleave' : 'mouseleave',
            event,
            el,
            props,
          )
        },
      ),
      press: (part: any, event: Event) =>
        runtimeOf(part.api).submenuTriggerEvent('click', event, part.el, part.props),
      bind: (el: Element, part: any) =>
        runtimeOf(part.api).bindSubmenuTrigger(el as HTMLElement, part),
      state: (state: View, _: Options, props: ItemProps) => ({
        disabled: disabledOf(state, props),
        highlighted: state.triggerHighlighted,
        open: state.open,
      }),
    }),
  }
}

/**
 * Asleep while closed, as every popup, except a submenu: its root renders only inside its open
 * parent's popup, and its trigger is an item of that list from the start.
 */
const menuAsleep = (options: Options) =>
  popupPrimitiveAsleep(options) && options.renderer?.parent?.type !== 'menu'

const popupUse = {
  name: 'popup',
  capability: {
    name: 'popup',
    slots: ['portal'],
    portal: 'portal',
    handle: 'handle',
    nest: 'menu',
  },
} as const

/** The list: the listbox engine with no selection, keyed by each item's `key`. */
const menuList = () =>
  /* @__PURE__ */ listboxRoot({
    slot: 'popup',
    item: null,
    params: (_: View, options: Options, api: Api) => ({
      multiple: false,
      readOnly: false,
      disabled: options.disabled,
      orientation: options.orientation,
      loopFocus: options.loopFocus,
      direction: options.renderer?.rtl ? ('rtl' as const) : ('ltr' as const),
      isItemEqualToValue: Object.is,
      // A filterable menu keeps focus on its input: the list is navigated virtually.
      focus: options.filter ? ('virtual' as const) : ('real' as const),
      allowEscape: Boolean(options.filter) && !options.filter?.autoHighlight,
      leaveOnBlur: !options.filter,
      ownKeys: (event: KeyboardEvent) => api.ownsKey(event),
      navigate: true,
      select: false,
      keysFromList: 'within' as const,
      commit() {},
      onHighlightCause: (item, cause) => api.onHighlight(item, cause),
    }),
    meta: (_: View, __: Options, props: { key: string; label?: string }) => ({
      value: props.key,
      disabled: false,
      label: props.label,
    }),
  })

/**
 * Menu as a primitive on the popup layer (01 · The primitive, Popup layer; BN-491). The runtime
 * (`popups/menuRuntime.ts`) keeps the store and runs the popup layer's open path; the list is the
 * listbox engine with no selection. A submenu is an instance of its own whose renderer passes
 * the parent menu's runtime as `renderer.parent`; its trigger is the `submenuTrigger` slot.
 */
export const menuPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'menu',
  options: menuOptions,
  uses: [popupUse, menuList()],
  state: menuState,
  // Known after the commit that mounts the root: open requests run from then (`MenuRoot`).
  client: () => ({ hydrated: true }),
  asleep: menuAsleep,
  api: /* @__PURE__ */ retainedRuntime((kernel) => createMenuRuntime(kernel)),
  slots: (slot) => menuSlots(slot, 'menu'),
})

/** ContextMenu: a Menu whose trigger is the area a right click or a long press opens it on. */
export const contextMenuPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'context-menu',
  options: menuOptions,
  uses: [popupUse, menuList()],
  state: menuState,
  // Known after the commit that mounts the root: open requests run from then (`MenuRoot`).
  client: () => ({ hydrated: true }),
  asleep: menuAsleep,
  api: /* @__PURE__ */ retainedRuntime((kernel) =>
    createMenuRuntime(kernel, createContextMenuRuntime),
  ),
  slots: (slot) => menuSlots(slot, 'context-menu'),
})

/** The element each part renders as. */
export const menuTags = {
  trigger: 'button',
  portal: 'div',
  positioner: 'div',
  popup: 'div',
  arrow: 'div',
  backdrop: 'div',
  viewport: 'div',
  item: 'div',
  linkItem: 'a',
  checkboxItem: 'div',
  checkboxItemIndicator: 'span',
  radioGroup: 'div',
  radioItem: 'div',
  radioItemIndicator: 'span',
  group: 'div',
  groupLabel: 'div',
  submenuTrigger: 'div',
  list: 'div',
  input: 'input',
  clear: 'button',
  empty: 'div',
} as const

export const contextMenuTags = { ...menuTags, trigger: 'div' } as const

/**
 * Controls a Menu imperatively and associates detached `Menu.Trigger` components with a
 * `Menu.Root`. The methods take effect only while a root using this handle is mounted.
 */
export class MenuHandle<Payload = unknown> extends AnchoredHandle {
  declare readonly '~payload'?: Payload

  constructor(componentName = 'Menu') {
    super(componentName)
  }

  /** Opens the menu and associates it with the trigger with the given id. */
  open(triggerId: string) {
    this.openByTrigger(triggerId)
  }

  /** Closes the menu. */
  close() {
    this.closePopup()
  }

  /** Whether the menu is open; `false` while no root is attached. */
  get isOpen() {
    return this.attachedStore?.select('open') ?? false
  }
}

/** Creates a handle to connect a Menu.Root with detached Menu.Trigger components. */
export function createMenuHandle<Payload>(): MenuHandle<Payload> {
  return new MenuHandle<Payload>()
}

const menuSampleItems: readonly PartChild[] = [
  { part: 'Menu.Item', children: ['Copy'] },
  { part: 'Menu.Item', bind: { disabled: 'itemDisabled' }, children: ['Cut'] },
  { part: 'Menu.LinkItem', props: { href: '#paste' }, children: ['Paste'] },
  { part: 'Menu.Separator' },
  {
    part: 'Menu.Group',
    children: [
      { part: 'Menu.GroupLabel', children: ['View'] },
      {
        part: 'Menu.CheckboxItem',
        props: { defaultChecked: true },
        children: [{ part: 'Menu.CheckboxItemIndicator' }, 'Ruler'],
      },
      {
        part: 'Menu.RadioGroup',
        props: { defaultValue: 'a' },
        children: [
          {
            part: 'Menu.RadioItem',
            props: { value: 'a' },
            children: [{ part: 'Menu.RadioItemIndicator' }, 'A'],
          },
          {
            part: 'Menu.RadioItem',
            props: { value: 'b' },
            children: [{ part: 'Menu.RadioItemIndicator' }, 'B'],
          },
        ],
      },
    ],
  },
  {
    part: 'Menu.SubmenuRoot',
    children: [
      { part: 'Menu.SubmenuTrigger', children: ['More'] },
      {
        part: 'Menu.Portal',
        children: [
          {
            part: 'Menu.Positioner',
            children: [
              { part: 'Menu.Popup', children: [{ part: 'Menu.Item', children: ['Share'] }] },
            ],
          },
        ],
      },
    ],
  },
]

export const menuTree: PartTree = {
  component: 'Menu',
  root: {
    part: 'FilterProvider',
    when: 'filter',
    children: [
      {
        part: 'Root',
        keep: true,
        options: true,
        children: [
          { part: 'Trigger', children: ['Actions'] },
          {
            part: 'Portal',
            when: '!inPlace',
            bind: { keepMounted: 'keepMounted' },
            children: [
              {
                part: 'Positioner',
                keep: true,
                children: [
                  {
                    part: 'Popup',
                    children: [
                      { part: 'Input', when: 'filter', props: { 'aria-label': 'Filter' } },
                      ...menuSampleItems,
                      { part: 'Empty', when: 'filter', children: ['None'] },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
}

export const contextMenuTree: PartTree = {
  component: 'ContextMenu',
  root: {
    part: 'Root',
    options: true,
    children: [
      { part: 'Trigger', children: ['Area'] },
      {
        part: 'Portal',
        when: '!inPlace',
        bind: { keepMounted: 'keepMounted' },
        children: [
          {
            part: 'Positioner',
            keep: true,
            children: [{ part: 'Popup', children: menuSampleItems }],
          },
        ],
      },
    ],
  },
}
