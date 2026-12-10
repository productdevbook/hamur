import { getSwipeAreaTouchAction, OPPOSITE_SWIPE_DIRECTION } from '@hamur/ui-core'
import type { DrawerSnapPoint, DrawerSwipeDirection } from '@hamur/ui-core'
import { definePrimitive, defineOptions, keyed, opt } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, ResolvedOptions, StateView } from '@hamur/ui-core/primitive/index'
import { dialogSlots, dialogState, DialogHandle } from './dialog'
import { DRAWER_CONTENT_ATTRIBUTE } from './drawer-touch'
import { createDrawerProviderRuntime, createDrawerRuntime } from './popups/drawerRuntime'
import type { DrawerProviderApi, DrawerRuntime } from './popups/drawerRuntime'
import type { DialogRenderer } from './popups/dialogRuntime'
import { retainedRuntime } from './popups/popupRuntime'
import { on, popupPrimitiveAsleep } from './popups/popupSlots'
import type { PartTree } from '@hamur/ui-core/primitive/index'

export {
  drawerContext,
  drawerVirtualKeyboard,
  nearestDrawer,
  DrawerVisualStateStore,
  NestedSwipeProgressStore,
  parentDrawer,
} from './popups/drawerRuntime'
export type {
  DrawerContext,
  DrawerProviderApi,
  DrawerRuntime,
  DrawerVirtualKeyboard,
  DrawerVisualState,
} from './popups/drawerRuntime'
const value = <T>() => /* @__PURE__ */ opt.value<T>()

const drawerOptions = /* @__PURE__ */ defineOptions({
  open: value<boolean | undefined>(),
  defaultOpen: /* @__PURE__ */ opt.boolean({ default: false }),
  onOpenChange: /* @__PURE__ */ opt.callback<(open: boolean, details: any) => void>(),
  onOpenChangeComplete: /* @__PURE__ */ opt.callback<(open: boolean) => void>(),
  actionsRef: value<{ current: unknown } | undefined>(),
  triggerId: /* @__PURE__ */ opt.id({ nullable: true }),
  defaultTriggerId: /* @__PURE__ */ opt.id({ nullable: true }),
  handle: value<DrawerHandle<any> | undefined>(),
  modal: /* @__PURE__ */ opt.value<boolean | 'trap-focus'>({ default: true }),
  disablePointerDismissal: /* @__PURE__ */ opt.boolean({
    default: false,
  }),
  swipeDirection: /* @__PURE__ */ opt.value<DrawerSwipeDirection>({
    default: 'down' as DrawerSwipeDirection,
  }),
  snapPoints: value<DrawerSnapPoint[] | undefined>(),
  snapToSequentialPoints: /* @__PURE__ */ opt.boolean({
    default: false,
  }),
  snapPoint: /* @__PURE__ */ opt.value<DrawerSnapPoint | null | undefined>({ controlled: true }),
  /** The nearest `Drawer.Provider`'s instance, which the renderer finds. */
  provider: /* @__PURE__ */ opt.value<AnyInstance | null | undefined>({ internal: true }),
  /** What the renderer gives the popup layer (`flushSync`, the enclosing dialog). */
  renderer: /* @__PURE__ */ opt.value<DialogRenderer | undefined>({ internal: true }),
})

type Options = ResolvedOptions<typeof drawerOptions>

/** The kernel state of a drawer: the dialog's, the snap point and what its parts render. */
export const drawerState = (options: Options) => ({
  ...dialogState(options as never),
  hydrated: false,
  resolvedSnapPoints: [] as unknown[],
  snapPointOffset: null as number | null,
  popupHeight: 0,
  frontmostHeight: 0,
  hasNestedDrawer: false,
  nestedSwiping: false,
  swiping: false,
  popupStyle:
    '--drawer-swipe-progress: 0; --nested-drawers: 0; --drawer-snap-point-offset: 0px; --drawer-swipe-strength: 1;',
  areaActive: keyed<string | null>(null),
  areaSwiping: keyed<string | null>(null),
})

type View = StateView<ReturnType<typeof drawerState>> & {
  snapPoint: DrawerSnapPoint | null | undefined
}
type AreaProps = {
  key: string
  disabled: boolean
  swipeDirection: DrawerSwipeDirection | undefined
}

const runtimeOf = (api: unknown) => api as DrawerRuntime
const areaDirection = (options: Options, props: AreaProps) =>
  props.swipeDirection ?? OPPOSITE_SWIPE_DIRECTION[options.swipeDirection]
const areaEnabled = (state: View, props: AreaProps) =>
  !props.disabled && (!state.open || state.areaActive.is(props.key))
const viewportEvent = (type: string) => (event: Event, part: any) =>
  runtimeOf(part.api).viewportEvent(type, event, part.el)
const areaEvent = (type: string) => (event: Event, part: any) =>
  runtimeOf(part.api).swipeAreaEvent(type, event, part.el)
const SWIPE_TYPES = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']
const TOUCH_TYPES = ['touchstart', 'touchend', 'touchcancel']
const handlers = (types: string[], make: (type: string) => (event: Event, part: any) => void) =>
  Object.fromEntries(types.map((type) => [type, make(type)]))

// A drawer's popup and viewport name their nested drawers, not the nested dialogs.
const withoutNestedDialog = ({ 'data-nested-dialog-open': _, ...attrs }: Record<string, any>) =>
  attrs

const drawerSlots = (slot: any) => {
  const dialog = dialogSlots('dialog')(slot)
  return {
    ...dialog,
    popup: slot({
      ...dialog.popup,
      attrs: {
        ...withoutNestedDialog(dialog.popup.attrs),
        style: (state: View) => state.popupStyle,
        'data-expanded': (state: View) => on(state.snapPoint === 1),
        'data-nested-drawer-open': (state: View) => on(state.nestedDrawers > 0),
        'data-nested-drawer-swiping': (state: View) => on(state.nestedSwiping),
        'data-swipe-direction': (_: View, options: Options) => options.swipeDirection,
        'data-swiping': (state: View) => on(state.swiping),
      },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindPopup(el as HTMLElement, part),
      state: (state: View, options: Options) => ({
        open: state.open,
        nested: state.nested,
        transitionStatus: state.transitionStatus,
        expanded: state.snapPoint === 1,
        nestedDrawerOpen: state.nestedDrawers > 0,
        nestedDrawerSwiping: state.nestedSwiping,
        swipeDirection: options.swipeDirection,
        swiping: state.swiping,
      }),
    }),
    backdrop: slot({
      ...dialog.backdrop,
      attrs: {
        ...dialog.backdrop.attrs,
        style: (state: View) =>
          `${state.open ? '' : 'pointer-events: none;'}user-select: none;-webkit-user-select: none;` +
          '--drawer-swipe-progress: 0;--drawer-swipe-strength: 1;',
      },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindBackdrop(el as HTMLElement, part),
    }),
    viewport: slot({
      ...dialog.viewport,
      attrs: withoutNestedDialog(dialog.viewport.attrs),
      on: handlers([...SWIPE_TYPES, ...TOUCH_TYPES], viewportEvent),
      bind: (el: Element, part: any) => runtimeOf(part.api).bindViewport(el as HTMLElement),
      state: (state: View) => ({
        open: state.open,
        nested: state.nested,
        transitionStatus: state.transitionStatus,
        nestedDialogOpen: state.nestedDialogs > 0,
      }),
    }),
    content: slot({ attrs: { [DRAWER_CONTENT_ATTRIBUTE]: '' } }),
    swipeArea: slot({
      props: {
        key: /* @__PURE__ */ opt.id(),
        disabled: /* @__PURE__ */ opt.boolean({ default: false }),
        swipeDirection: value<DrawerSwipeDirection | undefined>(),
      },
      attrs: {
        id: (_: View, __: Options, props: AreaProps) => props.key,
        role: 'presentation',
        'aria-hidden': 'true',
        style: (state: View, options: Options, props: AreaProps) =>
          `${areaEnabled(state, props) ? '' : 'pointer-events: none;'}touch-action: ${getSwipeAreaTouchAction(areaDirection(options, props))};`,
        'data-open': (state: View) => on(state.open),
        'data-closed': (state: View) => on(!state.open),
        'data-swiping': (state: View, _: Options, props: AreaProps) =>
          on(state.areaSwiping.is(props.key)),
        'data-swipe-direction': (_: View, options: Options, props: AreaProps) =>
          areaDirection(options, props),
        'data-disabled': (_: View, __: Options, props: AreaProps) => on(props.disabled),
      },
      on: {
        ...handlers(SWIPE_TYPES, areaEvent),
        ...handlers([...TOUCH_TYPES, 'touchmove'], areaEvent),
      },
      bind: (el: Element, part: any) => runtimeOf(part.api).bindSwipeArea(el as HTMLElement, part),
      state: (state: View, options: Options, props: AreaProps) => ({
        open: state.open,
        swiping: state.areaSwiping.is(props.key),
        swipeDirection: areaDirection(options, props),
        disabled: props.disabled,
      }),
    }),
  }
}

/**
 * Drawer as a primitive on the popup layer (01 · The primitive, Popup layer; BN-482): Dialog's
 * parts in its `drawer` mode, the drawer's own Popup, Backdrop and Viewport, Content and the
 * swipe areas. The runtime (`popups/drawerRuntime.ts`) adds the snap points, the nesting of
 * heights and swipes, the viewport's controllers and the provider's registry to the dialog's.
 */
export const drawerPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'drawer',
  options: drawerOptions,
  uses: [
    {
      name: 'popup',
      capability: {
        name: 'popup',
        slots: ['portal'],
        portal: 'portal',
        handle: 'handle',
        tree: false,
        nest: 'dialog',
      },
    },
  ],
  state: drawerState,
  // Known after the commit that mounts the root: the provider hears of it from then.
  client: () => ({ hydrated: true }),
  asleep: popupPrimitiveAsleep,
  api: /* @__PURE__ */ retainedRuntime((kernel) => createDrawerRuntime(kernel)),
  slots: drawerSlots,
})

/** The element each part renders as; the portal's node is the renderer's. */
export const drawerTags = {
  trigger: 'button',
  portal: 'div',
  popup: 'div',
  backdrop: 'div',
  viewport: 'div',
  title: 'h2',
  description: 'p',
  close: 'button',
  content: 'div',
  swipeArea: 'div',
} as const

const activeAttrs = {
  'data-active': (state: { active: boolean }) => on(state.active),
  'data-inactive': (state: { active: boolean }) => on(!state.active),
}

/**
 * `Drawer.Provider` (BN-482): a root with no element whose `api` is the registry of the open
 * drawers within it; `Drawer.Indent` and `Drawer.IndentBackground` are its parts. A drawer's
 * renderer gives the root the nearest provider's instance as its `provider` option.
 */
export const drawerProviderPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'drawer-provider',
  options: /* @__PURE__ */ defineOptions({}),
  state: () => ({ active: false }),
  // The indent keeps the visual state it bound to across StrictMode's destroy and keep.
  api: /* @__PURE__ */ retainedRuntime(createDrawerProviderRuntime),
  slots: (slot: any) => ({
    indent: slot({
      attrs: { ...activeAttrs, style: '--drawer-swipe-progress: 0;' },
      bind: (el: Element, part: any) => {
        const element = el as HTMLElement
        const store = (part.api as DrawerProviderApi).visualStateStore
        const sync = () => {
          const { swipeProgress, frontmostHeight } = store.getSnapshot()
          element.style.setProperty(
            '--drawer-swipe-progress',
            `${swipeProgress > 0 ? swipeProgress : 0}`,
          )
          if (frontmostHeight > 0)
            element.style.setProperty('--drawer-height', `${frontmostHeight}px`)
          else element.style.removeProperty('--drawer-height')
        }
        sync()
        const stop = store.subscribe(sync)
        return () => {
          stop()
          element.style.setProperty('--drawer-swipe-progress', '0')
          element.style.removeProperty('--drawer-height')
        }
      },
      state: (state: { active: boolean }) => ({ active: state.active }),
    }),
    indentBackground: slot({
      attrs: activeAttrs,
      state: (state: { active: boolean }) => ({ active: state.active }),
    }),
  }),
})

export const drawerProviderTags = { indent: 'div', indentBackground: 'div' } as const

/**
 * Controls a Drawer imperatively and associates detached `Drawer.Trigger` components with a
 * `Drawer.Root`. Create one with `Drawer.createHandle()` and pass it to the `handle` prop of the
 * root and of any triggers rendered outside of it.
 *
 * The imperative methods take effect only while a root using this handle is mounted; calls made
 * before a root attaches (or after it unmounts) are ignored.
 */
export class DrawerHandle<Payload> extends DialogHandle<Payload> {
  // Nominal brand: makes this handle type distinct from `DialogHandle` and sibling handles so they
  // can't be passed interchangeably. Type-only; has no runtime presence.
  declare private readonly __drawerBrand: never
}

/**
 * Creates a new handle to connect a Drawer.Root with detached Drawer.Trigger components.
 */
export function createDrawerHandle<Payload>(): DrawerHandle<Payload> {
  return new DrawerHandle<Payload>()
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const drawerSamples = {
  swipeDirection: ['down', 'right'],
  modal: [true, false],
}

export const drawerTree: PartTree = {
  component: 'Drawer',
  root: {
    part: 'Provider',
    children: [
      { part: 'IndentBackground' },
      {
        part: 'Indent',
        children: [
          {
            part: 'Root',
            options: true,
            children: [
              { part: 'Trigger', children: ['Open'] },
              { part: 'SwipeArea' },
              {
                part: 'Portal',
                when: '!inPlace',
                bind: { keepMounted: 'keepMounted' },
                children: [
                  { part: 'Backdrop', keep: true },
                  {
                    part: 'Viewport',
                    keep: true,
                    children: [
                      {
                        part: 'Popup',
                        children: [
                          {
                            part: 'Content',
                            children: [
                              { part: 'Title', children: ['Title'] },
                              { part: 'Description', children: ['Description'] },
                              { part: 'Close', children: ['Close'] },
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
        ],
      },
    ],
  },
}
